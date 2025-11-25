// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {PurchaseLimitHook} from "../src/PurchaseLimitHook.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {Hooks} from "@uniswap/v4-core/src/libraries/Hooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {SwapParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {IHooks} from "@uniswap/v4-core/src/interfaces/IHooks.sol";
import {BaseHook} from "v4-periphery/src/utils/BaseHook.sol";

// Mock hook that skips address validation for testing
contract MockPurchaseLimitHook is PurchaseLimitHook {
    constructor(
        IPoolManager _poolManager, 
        address _trustedSigner, 
        Currency _limitedToken,
        uint160 _priceThresholdSqrtX96
    ) PurchaseLimitHook(_poolManager, _trustedSigner, _limitedToken, _priceThresholdSqrtX96) {}

    // Override to skip address validation in tests
    function validateHookAddress(BaseHook) internal pure override {}
}

contract PurchaseLimitHookTest is Test {
    MockPurchaseLimitHook hook;
    address trustedSigner;
    uint256 trustedSignerPk;
    IPoolManager poolManager;

    function setUp() public {
        // Create trusted signer
        trustedSignerPk = 0x1234;
        trustedSigner = vm.addr(trustedSignerPk);

        // Deploy mock pool manager (we'll use a simple address for now)
        poolManager = IPoolManager(address(0x1));

        // Use a mock currency address for the limited token
        Currency limitedToken = Currency.wrap(address(0x2));

        // Deploy mock hook (skips address validation)
        // Set price threshold to 0 (no threshold - always enforce limits)
        hook = new MockPurchaseLimitHook(poolManager, trustedSigner, limitedToken, 0);
    }

    function testGetPurchasedAmount() public view {
        bytes32 userId = keccak256("user1");
        uint256 amount = hook.getPurchasedAmount(userId);
        assertEq(amount, 0, "Initial purchased amount should be 0");
    }

    function testSignatureGeneration() public view {
        bytes32 userId = keccak256("user1");
        uint256 maxLimit = 1000;
        uint256 deadline = block.timestamp + 1 hours;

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

        (uint8 v, bytes32 r, bytes32 s) = vm.sign(trustedSignerPk, ethSignedMessageHash);
        bytes memory signature = abi.encodePacked(r, s, v);

        // Verify signature length
        assertEq(signature.length, 65, "Signature should be 65 bytes");
    }

    function testHookPermissions() public view {
        Hooks.Permissions memory permissions = hook.getHookPermissions();
        assertTrue(permissions.beforeSwap, "beforeSwap should be enabled");
        assertFalse(permissions.afterSwap, "afterSwap should be disabled");
        assertFalse(permissions.beforeAddLiquidity, "beforeAddLiquidity should be disabled");
    }

    function testTrustedSigner() public view {
        assertEq(hook.TRUSTED_SIGNER(), trustedSigner, "Trusted signer should match");
    }

    function testLimitedToken() public view {
        assertEq(Currency.unwrap(hook.LIMITED_TOKEN()), address(0x2), "Limited token should match");
    }

    // Note: Full integration tests with actual swaps would require:
    // 1. Deploying a real PoolManager
    // 2. Setting up pools with liquidity
    // 3. Mining a valid hook address (matching permissions)
    // This is beyond the scope of basic unit tests.
}
