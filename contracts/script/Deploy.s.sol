pragma solidity ^0.8.28;

import {Script} from "forge-std/Script.sol";
import {EquityIndexRegistry} from "../src/EquityIndexRegistry.sol";

contract DeployEquityIndexRegistry is Script {
    function run() external returns (EquityIndexRegistry registry) {
        require(vm.envOr("DEPLOY_CONFIRM", false), "Set DEPLOY_CONFIRM=true to authorize deployment");
        require(vm.envUint("EXPECTED_CHAIN_ID") == block.chainid, "Unexpected deployment chain");
        vm.startBroadcast();
        registry = new EquityIndexRegistry();
        vm.stopBroadcast();
    }
}
