pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {EquityIndexRegistry} from "../src/EquityIndexRegistry.sol";

contract EquityIndexRegistryTest is Test {
    EquityIndexRegistry private registry;
    address private creator = makeAddr("creator");
    address private other = makeAddr("other");
    address private firstToken = address(0x1001);
    address private secondToken = address(0x1002);
    address private thirdToken = address(0x1003);

    function setUp() external {
        registry = new EquityIndexRegistry();
    }

    function _tokens(address first, address second) private pure returns (address[] memory tokens) {
        tokens = new address[](2);
        tokens[0] = first;
        tokens[1] = second;
    }

    function _weights(uint16 first, uint16 second) private pure returns (uint16[] memory weights) {
        weights = new uint16[](2);
        weights[0] = first;
        weights[1] = second;
    }

    function _assertWeightsEq(uint16[] memory left, uint16[] memory right) private pure {
        assertEq(left.length, right.length);
        for (uint256 i = 0; i < left.length; i += 1) {
            assertEq(uint256(left[i]), uint256(right[i]));
        }
    }

    function _create() private returns (uint256) {
        vm.prank(creator);
        return registry.createIndex(
            "AI Infrastructure",
            "A transparent test methodology",
            _tokens(firstToken, secondToken),
            _weights(6000, 4000)
        );
    }

    function testCreateIndexStoresDefinitionAndEmitsEvent() external {
        address[] memory tokens = _tokens(firstToken, secondToken);
        uint16[] memory weights = _weights(6000, 4000);
        vm.expectEmit(true, true, true, true);
        emit EquityIndexRegistry.IndexCreated(
            1,
            creator,
            creator,
            "AI Infrastructure",
            "A transparent test methodology",
            tokens,
            weights,
            uint64(block.timestamp)
        );
        vm.prank(creator);
        uint256 indexId = registry.createIndex("AI Infrastructure", "A transparent test methodology", tokens, weights);
        EquityIndexRegistry.IndexView memory index = registry.getIndex(indexId);
        assertEq(indexId, 1);
        assertEq(registry.indexCount(), 1);
        assertEq(index.creator, creator);
        assertEq(index.owner, creator);
        assertEq(index.name, "AI Infrastructure");
        assertEq(index.constituents, tokens);
        _assertWeightsEq(index.weights, weights);
        assertEq(index.version, 1);
        assertTrue(index.active);
    }

    function testOnlyOwnerCanUpdateMetadata() external {
        uint256 indexId = _create();
        vm.prank(other);
        vm.expectRevert(EquityIndexRegistry.Unauthorized.selector);
        registry.updateMetadata(indexId, "Unauthorized", "Change");
        vm.warp(100);
        vm.prank(creator);
        registry.updateMetadata(indexId, "Semiconductor Leaders", "Updated methodology");
        EquityIndexRegistry.IndexView memory index = registry.getIndex(indexId);
        assertEq(index.name, "Semiconductor Leaders");
        assertEq(index.description, "Updated methodology");
        assertEq(index.version, 2);
        assertEq(index.updatedAt, 100);
        assertEq(index.createdAt, 1);
    }

    function testOwnerCanUpdateCompleteDefinition() external {
        uint256 indexId = _create();
        address[] memory tokens = new address[](3);
        tokens[0] = thirdToken;
        tokens[1] = secondToken;
        tokens[2] = firstToken;
        uint16[] memory weights = new uint16[](3);
        weights[0] = 5000;
        weights[1] = 3000;
        weights[2] = 2000;
        vm.prank(creator);
        registry.updateIndex(indexId, "Robotics", "Reordered definition", tokens, weights);
        EquityIndexRegistry.IndexView memory index = registry.getIndex(indexId);
        assertEq(index.name, "Robotics");
        assertEq(index.constituents, tokens);
        _assertWeightsEq(index.weights, weights);
        assertEq(index.version, 2);
    }

    function testOwnerCanUpdateConstituents() external {
        uint256 indexId = _create();
        vm.prank(creator);
        registry.updateConstituents(indexId, _tokens(secondToken, firstToken), _weights(2500, 7500));
        (address[] memory tokens, uint16[] memory weights) = registry.getConstituents(indexId);
        assertEq(tokens, _tokens(secondToken, firstToken));
        _assertWeightsEq(weights, _weights(2500, 7500));
        assertEq(registry.getIndex(indexId).version, 2);
    }

    function testOwnershipTransferMovesUpdatePermission() external {
        uint256 indexId = _create();
        vm.prank(creator);
        vm.expectEmit(true, true, true, true);
        emit EquityIndexRegistry.IndexOwnershipTransferred(indexId, creator, other);
        registry.transferIndexOwnership(indexId, other);
        assertEq(registry.getIndex(indexId).owner, other);
        assertEq(registry.getIndex(indexId).creator, creator);
        vm.prank(creator);
        vm.expectRevert(EquityIndexRegistry.Unauthorized.selector);
        registry.updateMetadata(indexId, "Old owner", "Cannot update");
        vm.prank(other);
        registry.updateMetadata(indexId, "New owner", "Can update");
    }

    function testOwnershipTransferRejectsZeroAndUnchangedAddress() external {
        uint256 indexId = _create();
        vm.startPrank(creator);
        vm.expectRevert(EquityIndexRegistry.InvalidAddress.selector);
        registry.transferIndexOwnership(indexId, address(0));
        vm.expectRevert(EquityIndexRegistry.NoChanges.selector);
        registry.transferIndexOwnership(indexId, creator);
        vm.stopPrank();
    }

    function testStatusChangesIncrementVersionAndRejectNoOp() external {
        uint256 indexId = _create();
        vm.prank(creator);
        registry.setIndexActive(indexId, false);
        assertFalse(registry.getIndex(indexId).active);
        assertEq(registry.getIndex(indexId).version, 2);
        vm.prank(creator);
        vm.expectRevert(EquityIndexRegistry.NoChanges.selector);
        registry.setIndexActive(indexId, false);
    }

    function testCreateRejectsEmptyIndex() external {
        vm.expectRevert(EquityIndexRegistry.EmptyIndex.selector);
        registry.createIndex("Empty", "", new address[](0), new uint16[](0));
    }

    function testCreateRejectsLengthMismatch() external {
        vm.expectRevert(EquityIndexRegistry.LengthMismatch.selector);
        registry.createIndex("Mismatch", "", _tokens(firstToken, secondToken), new uint16[](0));
    }

    function testCreateRejectsInvalidAllocation() external {
        vm.expectRevert(EquityIndexRegistry.InvalidAllocation.selector);
        registry.createIndex("Invalid", "", _tokens(firstToken, secondToken), _weights(5000, 4000));
    }

    function testCreateRejectsZeroWeight() external {
        vm.expectRevert(EquityIndexRegistry.InvalidWeight.selector);
        registry.createIndex("Zero", "", _tokens(firstToken, secondToken), _weights(10_000, 0));
    }

    function testCreateRejectsZeroTokenAddress() external {
        vm.expectRevert(EquityIndexRegistry.InvalidAddress.selector);
        registry.createIndex("Zero address", "", _tokens(firstToken, address(0)), _weights(5000, 5000));
    }

    function testCreateRejectsDuplicateToken() external {
        vm.expectRevert(EquityIndexRegistry.DuplicateConstituent.selector);
        registry.createIndex("Duplicate", "", _tokens(firstToken, firstToken), _weights(5000, 5000));
    }

    function testCreateRejectsTooManyConstituents() external {
        address[] memory tokens = new address[](21);
        uint16[] memory weights = new uint16[](21);
        for (uint160 i = 0; i < 21; i += 1) {
            tokens[i] = address(i + 1);
            weights[i] = 1;
        }
        weights[0] = 9980;
        vm.expectRevert(EquityIndexRegistry.TooManyConstituents.selector);
        registry.createIndex("Too many", "", tokens, weights);
    }

    function testCreateRejectsInvalidMetadata() external {
        vm.expectRevert(EquityIndexRegistry.InvalidMetadata.selector);
        registry.createIndex("", "", _tokens(firstToken, secondToken), _weights(5000, 5000));
        string memory longDescription = new string(1201);
        vm.expectRevert(EquityIndexRegistry.InvalidMetadata.selector);
        registry.createIndex("Description", longDescription, _tokens(firstToken, secondToken), _weights(5000, 5000));
    }

    function testGetIndexesEnumeratesInCreationOrder() external {
        _create();
        vm.prank(creator);
        registry.createIndex("Second", "", _tokens(firstToken, secondToken), _weights(5000, 5000));
        vm.prank(other);
        registry.createIndex("Third", "", _tokens(firstToken, secondToken), _weights(7000, 3000));
        EquityIndexRegistry.IndexView[] memory page = registry.getIndexes(1, 2);
        assertEq(page.length, 2);
        assertEq(page[0].indexId, 2);
        assertEq(page[1].indexId, 3);
        assertEq(page[1].owner, other);
        assertEq(registry.getIndexes(3, 100).length, 0);
        vm.expectRevert(EquityIndexRegistry.InvalidPageLimit.selector);
        registry.getIndexes(0, 0);
        vm.expectRevert(EquityIndexRegistry.InvalidPageLimit.selector);
        registry.getIndexes(0, 101);
    }

    function testMissingIndexReverts() external {
        vm.expectRevert(EquityIndexRegistry.IndexNotFound.selector);
        registry.getIndex(1);
    }

    function testFuzzValidTwoAssetAllocation(uint16 firstWeight) external {
        vm.assume(firstWeight > 0 && firstWeight < 10_000);
        uint256 indexId = registry.createIndex(
            "Fuzz", "", _tokens(firstToken, secondToken), _weights(firstWeight, uint16(10_000 - firstWeight))
        );
        assertEq(registry.getIndex(indexId).weights[0], firstWeight);
    }
}
