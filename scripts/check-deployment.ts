import {
  giwaSepoliaAutoRouteDeployment,
  giwaSepoliaTokenLockDeployment
} from "@ammora-protocol/sdk";

const d = giwaSepoliaAutoRouteDeployment;
if (d.chain.id !== 91342) throw new Error(`Wrong chain: ${d.chain.id}`);
if (d.contracts.launch.protocolVersion !== 4) throw new Error("Expected V4 launch deployment");
console.log("GIWA chain:", d.chain.id);
console.log("Launch Registry:", d.contracts.launch.configRegistry);
console.log("Launch Factory:", d.contracts.launch.factory);
console.log("Token lock deployment:", giwaSepoliaTokenLockDeployment);
