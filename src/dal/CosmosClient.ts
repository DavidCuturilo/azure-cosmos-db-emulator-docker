import { Container, CosmosClient } from '@azure/cosmos';

let cosmosClient: CosmosClient;
export function getCosmosClient(): CosmosClient {
  if (!cosmosClient) {
    let connectionString = '';

    cosmosClient = new CosmosClient({
      connectionString
    });
  }
  return cosmosClient;
}

export function setCosmosClient(provided: CosmosClient): void {
  cosmosClient = provided;
}

export function getCosmosContainer(): Container {
  return getCosmosClient()
    .database(process.env.cosmos_product_database || '')
    .container(process.env.cosmos_product_container || '');
}