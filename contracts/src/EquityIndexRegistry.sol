pragma solidity ^0.8.28;

contract EquityIndexRegistry {
    uint256 public constant TOTAL_WEIGHT_BPS = 10_000;
    uint256 public constant MAX_CONSTITUENTS = 20;
    uint256 public constant MAX_NAME_LENGTH = 80;
    uint256 public constant MAX_DESCRIPTION_LENGTH = 1200;

    struct IndexDefinition {
        address creator;
        address owner;
        string name;
        string description;
        address[] constituents;
        uint16[] weights;
        uint64 createdAt;
        uint64 updatedAt;
        uint64 version;
        bool active;
    }

    struct IndexView {
        uint256 indexId;
        address creator;
        address owner;
        string name;
        string description;
        address[] constituents;
        uint16[] weights;
        uint64 createdAt;
        uint64 updatedAt;
        uint64 version;
        bool active;
    }

    uint256 public indexCount;
    mapping(uint256 indexId => IndexDefinition) private indexes;

    event IndexCreated(
        uint256 indexed indexId,
        address indexed creator,
        address indexed owner,
        string name,
        string description,
        address[] constituents,
        uint16[] weights,
        uint64 timestamp
    );
    event IndexUpdated(
        uint256 indexed indexId,
        address indexed owner,
        string name,
        string description,
        address[] constituents,
        uint16[] weights,
        uint64 version,
        uint64 timestamp
    );
    event IndexOwnershipTransferred(uint256 indexed indexId, address indexed previousOwner, address indexed newOwner);
    event IndexStatusChanged(uint256 indexed indexId, bool active, uint64 version);

    error IndexNotFound();
    error Unauthorized();
    error InvalidAddress();
    error InvalidMetadata();
    error EmptyIndex();
    error TooManyConstituents();
    error LengthMismatch();
    error InvalidWeight();
    error InvalidAllocation();
    error DuplicateConstituent();
    error InvalidPageLimit();
    error NoChanges();

    modifier onlyOwner(uint256 indexId) {
        IndexDefinition storage index = _getIndex(indexId);
        if (msg.sender != index.owner) revert Unauthorized();
        _;
    }

    function createIndex(
        string calldata name,
        string calldata description,
        address[] calldata constituents,
        uint16[] calldata weights
    ) external returns (uint256 indexId) {
        _validateMetadata(name, description);
        _validateComposition(constituents, weights);
        indexCount += 1;
        indexId = indexCount;
        IndexDefinition storage index = indexes[indexId];
        index.creator = msg.sender;
        index.owner = msg.sender;
        index.name = name;
        index.description = description;
        index.constituents = constituents;
        index.weights = weights;
        index.createdAt = uint64(block.timestamp);
        index.updatedAt = uint64(block.timestamp);
        index.version = 1;
        index.active = true;
        emit IndexCreated(
            indexId, msg.sender, msg.sender, name, description, constituents, weights, uint64(block.timestamp)
        );
    }

    function updateIndex(
        uint256 indexId,
        string calldata name,
        string calldata description,
        address[] calldata constituents,
        uint16[] calldata weights
    ) external onlyOwner(indexId) {
        _validateMetadata(name, description);
        _validateComposition(constituents, weights);
        IndexDefinition storage index = indexes[indexId];
        index.name = name;
        index.description = description;
        index.constituents = constituents;
        index.weights = weights;
        _recordUpdate(indexId, index);
    }

    function updateMetadata(uint256 indexId, string calldata name, string calldata description)
        external
        onlyOwner(indexId)
    {
        _validateMetadata(name, description);
        IndexDefinition storage index = indexes[indexId];
        index.name = name;
        index.description = description;
        _recordUpdate(indexId, index);
    }

    function updateConstituents(uint256 indexId, address[] calldata constituents, uint16[] calldata weights)
        external
        onlyOwner(indexId)
    {
        _validateComposition(constituents, weights);
        IndexDefinition storage index = indexes[indexId];
        index.constituents = constituents;
        index.weights = weights;
        _recordUpdate(indexId, index);
    }

    function transferIndexOwnership(uint256 indexId, address newOwner) external onlyOwner(indexId) {
        if (newOwner == address(0)) revert InvalidAddress();
        IndexDefinition storage index = indexes[indexId];
        address previousOwner = index.owner;
        if (newOwner == previousOwner) revert NoChanges();
        index.owner = newOwner;
        emit IndexOwnershipTransferred(indexId, previousOwner, newOwner);
    }

    function setIndexActive(uint256 indexId, bool active) external onlyOwner(indexId) {
        IndexDefinition storage index = indexes[indexId];
        if (index.active == active) revert NoChanges();
        index.active = active;
        _recordUpdate(indexId, index);
        emit IndexStatusChanged(indexId, active, index.version);
    }

    function getIndex(uint256 indexId) external view returns (IndexView memory) {
        return _toView(indexId, _getIndex(indexId));
    }

    function getConstituents(uint256 indexId) external view returns (address[] memory, uint16[] memory) {
        IndexDefinition storage index = _getIndex(indexId);
        return (index.constituents, index.weights);
    }

    function getIndexes(uint256 offset, uint256 limit) external view returns (IndexView[] memory page) {
        if (limit == 0 || limit > 100) revert InvalidPageLimit();
        if (offset >= indexCount) return new IndexView[](0);
        uint256 remaining = indexCount - offset;
        uint256 count = remaining < limit ? remaining : limit;
        page = new IndexView[](count);
        for (uint256 i = 0; i < count; i += 1) {
            uint256 indexId = offset + i + 1;
            page[i] = _toView(indexId, indexes[indexId]);
        }
    }

    function _getIndex(uint256 indexId) private view returns (IndexDefinition storage index) {
        if (indexId == 0 || indexId > indexCount) revert IndexNotFound();
        return indexes[indexId];
    }

    function _toView(uint256 indexId, IndexDefinition storage index) private view returns (IndexView memory) {
        return IndexView({
            indexId: indexId,
            creator: index.creator,
            owner: index.owner,
            name: index.name,
            description: index.description,
            constituents: index.constituents,
            weights: index.weights,
            createdAt: index.createdAt,
            updatedAt: index.updatedAt,
            version: index.version,
            active: index.active
        });
    }

    function _recordUpdate(uint256 indexId, IndexDefinition storage index) private {
        index.version += 1;
        index.updatedAt = uint64(block.timestamp);
        emit IndexUpdated(
            indexId,
            index.owner,
            index.name,
            index.description,
            index.constituents,
            index.weights,
            index.version,
            uint64(block.timestamp)
        );
    }

    function _validateMetadata(string calldata name, string calldata description) private pure {
        uint256 nameLength = bytes(name).length;
        if (nameLength == 0 || nameLength > MAX_NAME_LENGTH || bytes(description).length > MAX_DESCRIPTION_LENGTH) {
            revert InvalidMetadata();
        }
    }

    function _validateComposition(address[] calldata constituents, uint16[] calldata weights) private pure {
        if (constituents.length == 0) revert EmptyIndex();
        if (constituents.length > MAX_CONSTITUENTS) revert TooManyConstituents();
        if (constituents.length != weights.length) revert LengthMismatch();
        uint256 totalWeight;
        for (uint256 i = 0; i < constituents.length; i += 1) {
            if (constituents[i] == address(0)) revert InvalidAddress();
            if (weights[i] == 0) revert InvalidWeight();
            totalWeight += weights[i];
            for (uint256 j = 0; j < i; j += 1) {
                if (constituents[i] == constituents[j]) revert DuplicateConstituent();
            }
        }
        if (totalWeight != TOTAL_WEIGHT_BPS) revert InvalidAllocation();
    }
}
