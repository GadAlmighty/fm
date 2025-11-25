// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {Deployers} from "@uniswap/v4-core/test/utils/Deployers.sol";
import {PurchaseLimitHook} from "../src/PurchaseLimitHook.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {Hooks} from "@uniswap/v4-core/src/libraries/Hooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {Currency, CurrencyLibrary} from "@uniswap/v4-core/src/types/Currency.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {PoolSwapTest} from "@uniswap/v4-core/src/test/PoolSwapTest.sol";
import {TickMath} from "@uniswap/v4-core/src/libraries/TickMath.sol";
import {MockERC20} from "solmate/src/test/utils/mocks/MockERC20.sol";
import {SwapParams, ModifyLiquidityParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
import {CustomRevert} from "@uniswap/v4-core/src/libraries/CustomRevert.sol";

contract PurchaseLimitHookIntegrationTest is Test, Deployers {
    using CurrencyLibrary for Currency;

    PurchaseLimitHook hook;
    address trustedSigner;
    uint256 trustedSignerPk;
    PoolKey poolKey;

    // Test users
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");

    function setUp() public {
        // 1. Deploy PoolManager and all routers
        deployFreshManagerAndRouters();

        // 2. Create trusted signer
        trustedSignerPk = 0x1234;
        trustedSigner = vm.addr(trustedSignerPk);

        // 3. Deploy and approve currencies first (needed for hook constructor)
        (currency0, currency1) = deployMintAndApprove2Currencies();

        // 4. Mine a valid hook address
        // The hook address must match the permissions bitmap
        uint160 flags = uint160(Hooks.BEFORE_SWAP_FLAG);
        address hookAddress = address(
            uint160(clearAllHookPermissionsMask | flags)
        );
        
        // Deploy hook at the mined address using deployCodeTo
        // currency1 is the limited token (community token)
        // currency0 is the payment token (USDC)
        // Price threshold = 0 (no threshold - always enforce limits for existing tests)
        deployCodeTo(
            "PurchaseLimitHook.sol",
            abi.encode(manager, trustedSigner, currency1, uint160(0)),
            hookAddress
        );

        hook = PurchaseLimitHook(hookAddress);

        // 5. Initialize pool with the hook
        // currency0 = payment token (USDC)
        // currency1 = limited token (community token)
        poolKey = PoolKey({
            currency0: currency0,
            currency1: currency1,
            fee: 3000,
            tickSpacing: 60,
            hooks: IHooks(address(hook))
        });

        manager.initialize(poolKey, SQRT_PRICE_1_1);

        // 6. Add significant liquidity to the pool to prevent price limit errors
        modifyLiquidityRouter.modifyLiquidity(
            poolKey,
            ModifyLiquidityParams({
                tickLower: -600,
                tickUpper: 600,
                liquidityDelta: 100e18,
                salt: bytes32(0)
            }),
            ZERO_BYTES
        );

        // 7. Setup test users with tokens
        deal(Currency.unwrap(currency0), alice, 100 ether);
        deal(Currency.unwrap(currency1), alice, 100 ether);
        deal(Currency.unwrap(currency0), bob, 100 ether);
        deal(Currency.unwrap(currency1), bob, 100 ether);
    }

    function testSwapWithValidSignature() public {
        // Prepare swap parameters
        bytes32 userId = keccak256("alice");
        uint256 maxLimit = 10 ether;
        uint256 deadline = block.timestamp + 1 hours;
        uint256 swapAmount = 0.1 ether;

        // Create signature
        bytes memory signature = _createSignature(userId, maxLimit, deadline);

        // Encode hook data
        bytes memory hookData = abi.encode(userId, maxLimit, deadline, signature);

        // Approve tokens
        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(
            address(swapRouter),
            type(uint256).max
        );

        // Execute swap
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -int256(swapAmount),
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );
        vm.stopPrank();

        // Verify purchase was tracked
        assertEq(hook.getPurchasedAmount(userId), swapAmount);
    }

    function testSwapExceedsLimit() public {
        bytes32 userId = keccak256("alice");
        uint256 maxLimit = 0.1 ether;
        uint256 deadline = block.timestamp + 1 hours;
        uint256 swapAmount = 0.2 ether; // Exceeds limit

        bytes memory signature = _createSignature(userId, maxLimit, deadline);
        bytes memory hookData = abi.encode(userId, maxLimit, deadline, signature);

        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(
            address(swapRouter),
            type(uint256).max
        );

        // Expect revert wrapped in CustomRevert.WrappedError
        vm.expectRevert(
            abi.encodeWithSelector(
                CustomRevert.WrappedError.selector,
                address(hook),
                IHooks.beforeSwap.selector,
                abi.encodeWithSelector(PurchaseLimitHook.PurchaseLimitExceeded.selector),
                abi.encodeWithSelector(Hooks.HookCallFailed.selector)
            )
        );
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -int256(swapAmount),
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );
        vm.stopPrank();
    }

    function testMultipleSwapsAccumulate() public {
        bytes32 userId = keccak256("alice");
        uint256 maxLimit = 1 ether;
        uint256 deadline = block.timestamp + 1 hours;

        bytes memory signature = _createSignature(userId, maxLimit, deadline);
        bytes memory hookData = abi.encode(userId, maxLimit, deadline, signature);

        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(
            address(swapRouter),
            type(uint256).max
        );

        // First swap: 0.3 ether
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -0.3 ether,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );

        assertEq(hook.getPurchasedAmount(userId), 0.3 ether);

        // Second swap: 0.4 ether (total: 0.7 ether)
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -0.4 ether,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );

        assertEq(hook.getPurchasedAmount(userId), 0.7 ether);

        // Third swap: 0.4 ether would exceed limit (total would be 1.1 ether)
        vm.expectRevert(
            abi.encodeWithSelector(
                CustomRevert.WrappedError.selector,
                address(hook),
                IHooks.beforeSwap.selector,
                abi.encodeWithSelector(PurchaseLimitHook.PurchaseLimitExceeded.selector),
                abi.encodeWithSelector(Hooks.HookCallFailed.selector)
            )
        );
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -0.4 ether,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );

        vm.stopPrank();
    }

    function testExpiredSignature() public {
        bytes32 userId = keccak256("alice");
        uint256 maxLimit = 10 ether;
        uint256 deadline = block.timestamp + 1 hours;

        bytes memory signature = _createSignature(userId, maxLimit, deadline);
        bytes memory hookData = abi.encode(userId, maxLimit, deadline, signature);

        // Warp time past deadline
        vm.warp(deadline + 1);

        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(
            address(swapRouter),
            type(uint256).max
        );

        vm.expectRevert(
            abi.encodeWithSelector(
                CustomRevert.WrappedError.selector,
                address(hook),
                IHooks.beforeSwap.selector,
                abi.encodeWithSelector(PurchaseLimitHook.SignatureExpired.selector),
                abi.encodeWithSelector(Hooks.HookCallFailed.selector)
            )
        );
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -1 ether,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );
        vm.stopPrank();
    }

    function testInvalidSignature() public {
        bytes32 userId = keccak256("alice");
        uint256 maxLimit = 10 ether;
        uint256 deadline = block.timestamp + 1 hours;

        // Create signature with wrong signer
        uint256 wrongPk = 0x5678;
        bytes memory wrongSignature = _createSignatureWithPk(
            userId,
            maxLimit,
            deadline,
            wrongPk
        );
        bytes memory hookData = abi.encode(userId, maxLimit, deadline, wrongSignature);

        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(
            address(swapRouter),
            type(uint256).max
        );

        vm.expectRevert(
            abi.encodeWithSelector(
                CustomRevert.WrappedError.selector,
                address(hook),
                IHooks.beforeSwap.selector,
                abi.encodeWithSelector(PurchaseLimitHook.InvalidSignature.selector),
                abi.encodeWithSelector(Hooks.HookCallFailed.selector)
            )
        );
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -1 ether,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );
        vm.stopPrank();
    }

    function testDifferentUsersHaveSeparateLimits() public {
        bytes32 aliceId = keccak256("alice");
        bytes32 bobId = keccak256("bob");
        uint256 maxLimit = 0.5 ether;
        uint256 deadline = block.timestamp + 1 hours;

        // Alice swaps 0.4 ether
        bytes memory aliceSignature = _createSignature(aliceId, maxLimit, deadline);
        bytes memory aliceHookData = abi.encode(aliceId, maxLimit, deadline, aliceSignature);

        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(
            address(swapRouter),
            type(uint256).max
        );
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -0.4 ether,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            aliceHookData
        );
        vm.stopPrank();

        // Bob swaps 0.3 ether (should succeed, separate limit)
        bytes memory bobSignature = _createSignature(bobId, maxLimit, deadline);
        bytes memory bobHookData = abi.encode(bobId, maxLimit, deadline, bobSignature);

        vm.startPrank(bob);
        MockERC20(Currency.unwrap(currency0)).approve(
            address(swapRouter),
            type(uint256).max
        );
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -0.3 ether,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            bobHookData
        );
        vm.stopPrank();

        // Verify separate tracking
        assertEq(hook.getPurchasedAmount(aliceId), 0.4 ether);
        assertEq(hook.getPurchasedAmount(bobId), 0.3 ether);
    }

    function testExactLimitSwap() public {
        bytes32 userId = keccak256("alice");
        uint256 maxLimit = 0.5 ether;
        uint256 deadline = block.timestamp + 1 hours;

        bytes memory signature = _createSignature(userId, maxLimit, deadline);
        bytes memory hookData = abi.encode(userId, maxLimit, deadline, signature);

        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(
            address(swapRouter),
            type(uint256).max
        );

        // Swap exactly to the limit should succeed
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -int256(maxLimit),
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );

        assertEq(hook.getPurchasedAmount(userId), maxLimit);

        // Any additional swap should fail
        vm.expectRevert(
            abi.encodeWithSelector(
                CustomRevert.WrappedError.selector,
                address(hook),
                IHooks.beforeSwap.selector,
                abi.encodeWithSelector(PurchaseLimitHook.PurchaseLimitExceeded.selector),
                abi.encodeWithSelector(Hooks.HookCallFailed.selector)
            )
        );
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -1,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );

        vm.stopPrank();
    }



    function testExactOutputSwap() public {
        bytes32 userId = keccak256("alice");
        uint256 maxLimit = 10 ether;
        uint256 deadline = block.timestamp + 1 hours;
        uint256 outputAmount = 0.1 ether;

        bytes memory signature = _createSignature(userId, maxLimit, deadline);
        bytes memory hookData = abi.encode(userId, maxLimit, deadline, signature);

        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(
            address(swapRouter),
            type(uint256).max
        );

        // Exact output swap (positive amountSpecified)
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: int256(outputAmount),
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );
        vm.stopPrank();

        // Verify purchase was tracked
        assertEq(hook.getPurchasedAmount(userId), outputAmount);
    }

    function testHookPermissions() public view {
        Hooks.Permissions memory permissions = hook.getHookPermissions();
        assertTrue(permissions.beforeSwap, "beforeSwap should be enabled");
        assertFalse(permissions.afterSwap, "afterSwap should be disabled");
        assertFalse(permissions.beforeAddLiquidity, "beforeAddLiquidity should be disabled");
        assertFalse(permissions.afterAddLiquidity, "afterAddLiquidity should be disabled");
    }

    function testTrustedSigner() public view {
        assertEq(hook.TRUSTED_SIGNER(), trustedSigner, "Trusted signer should match");
    }

    function testLimitedToken() public view {
        assertEq(Currency.unwrap(hook.LIMITED_TOKEN()), Currency.unwrap(currency1), "Limited token should be currency1");
    }

    function testUnrestrictedSellOfLimitedToken() public {
        // Selling the limited token (currency1 → currency0) should not require signature or enforce limits
        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency1)).approve(address(swapRouter), type(uint256).max);

        // Sell 10 ether of limited token without any hookData
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: false,  // Selling currency1 (limited token) for currency0
                amountSpecified: -10 ether,
                sqrtPriceLimitX96: MAX_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            "" // No hookData needed for sells
        );

        vm.stopPrank();

        // No purchase should be tracked for sells
        bytes32 userId = keccak256("alice");
        assertEq(hook.getPurchasedAmount(userId), 0);
    }

    function testSellAfterBuyingToLimit() public {
        bytes32 userId = keccak256("alice");
        uint256 maxLimit = 0.5 ether;
        uint256 deadline = block.timestamp + 1 hours;

        bytes memory signature = _createSignature(userId, maxLimit, deadline);
        bytes memory hookData = abi.encode(userId, maxLimit, deadline, signature);

        vm.startPrank(alice);
        
        // First, buy limited token up to the limit
        MockERC20(Currency.unwrap(currency0)).approve(address(swapRouter), type(uint256).max);
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: true,  // Buying currency1 (limited token)
                amountSpecified: -int256(maxLimit),
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );

        assertEq(hook.getPurchasedAmount(userId), maxLimit);

        // Now sell way more than we bought (should succeed without restrictions)
        MockERC20(Currency.unwrap(currency1)).approve(address(swapRouter), type(uint256).max);
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: false,  // Selling currency1 (limited token)
                amountSpecified: -10 ether,  // Selling much more than we bought
                sqrtPriceLimitX96: MAX_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            "" // No hookData needed for sells
        );

        // Purchase amount should still be at the limit (sells don't affect it)
        assertEq(hook.getPurchasedAmount(userId), maxLimit);

        vm.stopPrank();
    }

    function testBuyingPaymentTokenIsUnrestricted() public {
        // Buying currency0 (payment token) by selling currency1 should be unrestricted
        // This is the same as testUnrestrictedSellOfLimitedToken but explicitly tests the other direction
        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency1)).approve(address(swapRouter), type(uint256).max);

        // Swap currency1 → currency0 (buying payment token, selling limited token)
        swapRouter.swap(
            poolKey,
            SwapParams({
                zeroForOne: false,
                amountSpecified: -5 ether,
                sqrtPriceLimitX96: MAX_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            "" // No hookData needed
        );

        vm.stopPrank();

        bytes32 userId = keccak256("alice");
        assertEq(hook.getPurchasedAmount(userId), 0);
    }

    // Helper function to create valid signatures
    function _createSignature(
        bytes32 userId,
        uint256 maxLimit,
        uint256 deadline
    ) internal view returns (bytes memory) {
        return _createSignatureWithPk(userId, maxLimit, deadline, trustedSignerPk);
    }

    function _createSignatureWithPk(
        bytes32 userId,
        uint256 maxLimit,
        uint256 deadline,
        uint256 pk
    ) internal view returns (bytes memory) {
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                userId,
                maxLimit,
                deadline,
                block.chainid,
                address(hook)
            )
        );

        bytes32 ethSignedMessageHash = keccak256(
            abi.encodePacked("\x19Ethereum Signed Message:\n32", messageHash)
        );

        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, ethSignedMessageHash);
        return abi.encodePacked(r, s, v);
    }

    function _createSignatureForHook(
        bytes32 userId,
        uint256 maxLimit,
        uint256 deadline,
        address hookAddress
    ) internal view returns (bytes memory) {
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                userId,
                maxLimit,
                deadline,
                block.chainid,
                hookAddress
            )
        );

        bytes32 ethSignedMessageHash = keccak256(
            abi.encodePacked("\x19Ethereum Signed Message:\n32", messageHash)
        );

        (uint8 v, bytes32 r, bytes32 s) = vm.sign(trustedSignerPk, ethSignedMessageHash);
        return abi.encodePacked(r, s, v);
    }

    // ============================================
    // EDGE CASE TESTS: Asymmetric Liquidity Pool
    // ============================================
    // These tests simulate the product flow where:
    // 1. Pool starts with 100% limited token, 0 USDC
    // 2. Users buy limited token (adding USDC to pool)
    // 3. All holders can sell unlimited amounts back

    function testAsymmetricPool_InitialBuyAddsLiquidity() public {
        // Create a new pool with asymmetric liquidity using different fee
        PoolKey memory asymmetricPoolKey = PoolKey({
            currency0: currency0,  // USDC (payment token)
            currency1: currency1,  // Limited token
            fee: 500,  // Different fee to create a new pool
            tickSpacing: 10,
            hooks: IHooks(address(hook))
        });

        // Initialize at a price where limited token is very cheap
        // SQRT_PRICE_1_4 means 1 unit of currency1 costs 0.25 units of currency0
        manager.initialize(asymmetricPoolKey, SQRT_PRICE_1_4);

        // Add liquidity: 1000 ether of limited token, 0 USDC
        // This simulates the entire token supply being deposited
        modifyLiquidityRouter.modifyLiquidity(
            asymmetricPoolKey,
            ModifyLiquidityParams({
                tickLower: TickMath.minUsableTick(10),
                tickUpper: TickMath.maxUsableTick(10),
                liquidityDelta: 1000e18,
                salt: bytes32(0)
            }),
            ZERO_BYTES
        );

        // Now alice buys some limited token with USDC
        bytes32 userId = keccak256("alice");
        uint256 maxLimit = 10 ether;
        uint256 deadline = block.timestamp + 1 hours;
        uint256 buyAmount = 5 ether;

        bytes memory signature = _createSignature(userId, maxLimit, deadline);
        bytes memory hookData = abi.encode(userId, maxLimit, deadline, signature);

        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(address(swapRouter), type(uint256).max);

        // Buy limited token (this adds USDC to the pool)
        swapRouter.swap(
            asymmetricPoolKey,
            SwapParams({
                zeroForOne: true,  // USDC → Limited Token
                amountSpecified: -int256(buyAmount),
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({
                takeClaims: false,
                settleUsingBurn: false
            }),
            hookData
        );

        vm.stopPrank();

        // Verify purchase was tracked
        assertEq(hook.getPurchasedAmount(userId), buyAmount);
    }

    function testAsymmetricPool_MultipleUsersBuyThenAllSell() public {
        // Create asymmetric pool with different fee
        PoolKey memory asymmetricPoolKey = PoolKey({
            currency0: currency0,
            currency1: currency1,
            fee: 100,  // Different fee
            tickSpacing: 1,
            hooks: IHooks(address(hook))
        });

        manager.initialize(asymmetricPoolKey, SQRT_PRICE_1_4);

        // Add 1000 ether of limited token liquidity
        modifyLiquidityRouter.modifyLiquidity(
            asymmetricPoolKey,
            ModifyLiquidityParams({
                tickLower: TickMath.minUsableTick(1),
                tickUpper: TickMath.maxUsableTick(1),
                liquidityDelta: 1000e18,
                salt: bytes32(0)
            }),
            ZERO_BYTES
        );

        // Alice buys 3 ether
        bytes32 aliceId = keccak256("alice");
        uint256 aliceLimit = 5 ether;
        uint256 deadline = block.timestamp + 1 hours;

        bytes memory aliceSignature = _createSignature(aliceId, aliceLimit, deadline);
        bytes memory aliceHookData = abi.encode(aliceId, aliceLimit, deadline, aliceSignature);

        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(address(swapRouter), type(uint256).max);
        swapRouter.swap(
            asymmetricPoolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -3 ether,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            aliceHookData
        );
        vm.stopPrank();

        // Bob buys 2 ether
        bytes32 bobId = keccak256("bob");
        uint256 bobLimit = 5 ether;

        bytes memory bobSignature = _createSignature(bobId, bobLimit, deadline);
        bytes memory bobHookData = abi.encode(bobId, bobLimit, deadline, bobSignature);

        vm.startPrank(bob);
        MockERC20(Currency.unwrap(currency0)).approve(address(swapRouter), type(uint256).max);
        swapRouter.swap(
            asymmetricPoolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -2 ether,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            bobHookData
        );
        vm.stopPrank();

        // Verify both purchases were tracked
        assertEq(hook.getPurchasedAmount(aliceId), 3 ether);
        assertEq(hook.getPurchasedAmount(bobId), 2 ether);

        // Now both alice and bob sell ALL their tokens (unrestricted)
        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency1)).approve(address(swapRouter), type(uint256).max);
        swapRouter.swap(
            asymmetricPoolKey,
            SwapParams({
                zeroForOne: false,  // Selling limited token
                amountSpecified: -50 ether,  // Selling way more than bought
                sqrtPriceLimitX96: MAX_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            "" // No hookData needed for sells
        );
        vm.stopPrank();

        vm.startPrank(bob);
        MockERC20(Currency.unwrap(currency1)).approve(address(swapRouter), type(uint256).max);
        swapRouter.swap(
            asymmetricPoolKey,
            SwapParams({
                zeroForOne: false,
                amountSpecified: -50 ether,
                sqrtPriceLimitX96: MAX_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            ""
        );
        vm.stopPrank();

        // Verify that limits have been lifted and no purchase amount is tracked
        assertTrue(newHook.limitsLifted(), "Limits should be lifted after price threshold reached");
        bytes32 userId = keccak256("alice");
        assertEq(newHook.getPurchasedAmount(userId), 0, "No purchase should be recorded when limits are lifted");
    }

    function testAsymmetricPool_BuyToLimitThenSellEverything() public {
        // Create asymmetric pool with different fee
        PoolKey memory asymmetricPoolKey = PoolKey({
            currency0: currency0,
            currency1: currency1,
            fee: 10000,  // Different fee
            tickSpacing: 200,
            hooks: IHooks(address(hook))
        });

        manager.initialize(asymmetricPoolKey, SQRT_PRICE_1_4);

        modifyLiquidityRouter.modifyLiquidity(
            asymmetricPoolKey,
            ModifyLiquidityParams({
                tickLower: TickMath.minUsableTick(200),
                tickUpper: TickMath.maxUsableTick(200),
                liquidityDelta: 1000e18,
                salt: bytes32(0)
            }),
            ZERO_BYTES
        );

        // Alice buys exactly to her limit
        bytes32 userId = keccak256("alice");
        uint256 maxLimit = 5 ether;
        uint256 deadline = block.timestamp + 1 hours;

        bytes memory signature = _createSignature(userId, maxLimit, deadline);
        bytes memory hookData = abi.encode(userId, maxLimit, deadline, signature);

        vm.startPrank(alice);
        MockERC20(Currency.unwrap(currency0)).approve(address(swapRouter), type(uint256).max);

        // Buy to the limit
        swapRouter.swap(
            asymmetricPoolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -int256(maxLimit),
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            hookData
        );

        assertEq(hook.getPurchasedAmount(userId), maxLimit);

        // Try to buy more (should fail)
        vm.expectRevert(
            abi.encodeWithSelector(
                CustomRevert.WrappedError.selector,
                address(hook),
                IHooks.beforeSwap.selector,
                abi.encodeWithSelector(PurchaseLimitHook.PurchaseLimitExceeded.selector),
                abi.encodeWithSelector(Hooks.HookCallFailed.selector)
            )
        );
        swapRouter.swap(
            asymmetricPoolKey,
            SwapParams({
                zeroForOne: true,
                amountSpecified: -1,
                sqrtPriceLimitX96: MIN_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            hookData
        );

        // Now sell everything (should succeed)
        MockERC20(Currency.unwrap(currency1)).approve(address(swapRouter), type(uint256).max);
        swapRouter.swap(
            asymmetricPoolKey,
            SwapParams({
                zeroForOne: false,
                amountSpecified: -100 ether,  // Sell way more than limit
                sqrtPriceLimitX96: MAX_PRICE_LIMIT
            }),
            PoolSwapTest.TestSettings({takeClaims: false, settleUsingBurn: false}),
            ""
        );

        vm.stopPrank();

        // Purchase tracking unchanged
        assertEq(hook.getPurchasedAmount(userId), maxLimit);
    }
}
