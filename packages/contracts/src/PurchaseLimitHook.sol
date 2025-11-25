// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {BaseHook} from "v4-periphery/src/utils/BaseHook.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {Hooks} from "@uniswap/v4-core/src/libraries/Hooks.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {PoolId, PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";

import {BeforeSwapDelta, BeforeSwapDeltaLibrary} from "@uniswap/v4-core/src/types/BeforeSwapDelta.sol";
import {SwapParams} from "@uniswap/v4-core/src/types/PoolOperation.sol";
import {StateLibrary} from "@uniswap/v4-core/src/libraries/StateLibrary.sol";


contract PurchaseLimitHook is BaseHook {
    using BeforeSwapDeltaLibrary for BeforeSwapDelta;
    using PoolIdLibrary for PoolKey;
    using StateLibrary for IPoolManager;

    // State
    address public immutable TRUSTED_SIGNER;
    Currency public immutable LIMITED_TOKEN;
    uint160 public immutable PRICE_THRESHOLD_SQRT_X96;
    
    mapping(bytes32 => uint256) public userPurchases;
    
    // Cached state: once price threshold is reached, this is set to true permanently
    bool public limitsLifted;

    // Errors
    error InvalidSignature();
    error SignatureExpired();
    error PurchaseLimitExceeded();
    error InvalidSigner();

    constructor(
        IPoolManager _poolManager, 
        address _trustedSigner, 
        Currency _limitedToken,
        uint160 _priceThresholdSqrtX96
    ) BaseHook(_poolManager) {
        TRUSTED_SIGNER = _trustedSigner;
        LIMITED_TOKEN = _limitedToken;
        PRICE_THRESHOLD_SQRT_X96 = _priceThresholdSqrtX96;
        limitsLifted = false;
    }

    function getHookPermissions() public pure override returns (Hooks.Permissions memory) {
        return Hooks.Permissions({
            beforeInitialize: false,
            afterInitialize: false,
            beforeAddLiquidity: false,
            afterAddLiquidity: false,
            beforeRemoveLiquidity: false,
            afterRemoveLiquidity: false,
            beforeSwap: true,
            afterSwap: false,
            beforeDonate: false,
            afterDonate: false,
            beforeSwapReturnDelta: false,
            afterSwapReturnDelta: false,
            afterAddLiquidityReturnDelta: false,
            afterRemoveLiquidityReturnDelta: false
        });
    }

    /// @notice Check if price threshold has been reached and cache the result
    /// @dev Once limitsLifted is true, it stays true permanently (gas optimization)
    function _checkAndUpdateLimitsLifted(PoolKey calldata poolKey) internal {
        // If already lifted, no need to check again
        if (limitsLifted) {
            return;
        }
        
        // Get current price from pool
        (uint160 sqrtPriceX96,,,) = poolManager.getSlot0(poolKey.toId());
        
        // Determine if limited token price has reached threshold
        // If currency1 is limited token:
        //   - sqrtPriceX96 represents price of currency1 in terms of currency0
        //   - Higher sqrtPriceX96 = higher currency1 price
        // If currency0 is limited token:
        //   - sqrtPriceX96 represents price of currency1 in terms of currency0  
        //   - Lower sqrtPriceX96 = higher currency0 price (inverted)
        
        bool limitedTokenIsCurrency1 = poolKey.currency1 == LIMITED_TOKEN;
        bool thresholdReached;
        
        if (limitedTokenIsCurrency1) {
            // Limited token is currency1
            // Lift limits if current price >= threshold
            thresholdReached = sqrtPriceX96 >= PRICE_THRESHOLD_SQRT_X96;
        } else {
            // Limited token is currency0
            // Lift limits if current price <= threshold (inverted relationship)
            thresholdReached = sqrtPriceX96 <= PRICE_THRESHOLD_SQRT_X96;
        }
        
        // Cache the result permanently
        if (thresholdReached) {
            limitsLifted = true;
        }
    }


    function _beforeSwap(
        address,
        PoolKey calldata poolKey,
        SwapParams calldata params,
        bytes calldata hookData
    ) internal override returns (bytes4, BeforeSwapDelta, uint24) {
        // Determine if this swap is buying the limited token
        // zeroForOne = true: selling currency0, buying currency1
        // zeroForOne = false: selling currency1, buying currency0
        bool isBuyingLimitedToken = params.zeroForOne 
            ? (poolKey.currency1 == LIMITED_TOKEN)
            : (poolKey.currency0 == LIMITED_TOKEN);
        
        // If not buying the limited token (i.e., selling it or swapping other tokens),
        // allow the swap without any restrictions
        if (!isBuyingLimitedToken) {
            return (BaseHook.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0);
        }
        
        // Check if price threshold has been reached (cached for gas efficiency)
        _checkAndUpdateLimitsLifted(poolKey);
        
        // If limits have been lifted, allow unrestricted swaps
        if (limitsLifted) {
            return (BaseHook.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0);
        }
        
        // Calculate the amount being purchased
        uint256 amount = params.amountSpecified < 0 
            ? uint256(-params.amountSpecified) 
            : uint256(params.amountSpecified);

        // Decode hookData
        (bytes32 userId, uint256 maxLimit, uint256 deadline, bytes memory signature) = 
            abi.decode(hookData, (bytes32, uint256, uint256, bytes));

        // 1. Verify Deadline
        if (block.timestamp > deadline) revert SignatureExpired();

        // 2. Verify Signature
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                userId,
                maxLimit,
                deadline,
                block.chainid,
                address(this)
            )
        );
        
        // Add Ethereum Signed Message prefix
        bytes32 ethSignedMessageHash = keccak256(
            abi.encodePacked("\x19Ethereum Signed Message:\n32", messageHash)
        );

        if (recoverSigner(ethSignedMessageHash, signature) != TRUSTED_SIGNER) {
            revert InvalidSignature();
        }

        // 3. Check & Update Limit
        uint256 currentPurchased = userPurchases[userId];
        if (currentPurchased + amount > maxLimit) revert PurchaseLimitExceeded();

        userPurchases[userId] = currentPurchased + amount;

        return (BaseHook.beforeSwap.selector, BeforeSwapDeltaLibrary.ZERO_DELTA, 0);
    }

    function getPurchasedAmount(bytes32 userId) external view returns (uint256) {
        return userPurchases[userId];
    }

    // Internal helper for signature recovery
    function recoverSigner(bytes32 _ethSignedMessageHash, bytes memory _signature) internal pure returns (address) {
        (bytes32 r, bytes32 s, uint8 v) = splitSignature(_signature);
        return ecrecover(_ethSignedMessageHash, v, r, s);
    }

    function splitSignature(bytes memory sig) internal pure returns (bytes32 r, bytes32 s, uint8 v) {
        require(sig.length == 65, "Invalid signature length");
        assembly {
            r := mload(add(sig, 32))
            s := mload(add(sig, 64))
            v := byte(0, mload(add(sig, 96)))
        }
    }
}
