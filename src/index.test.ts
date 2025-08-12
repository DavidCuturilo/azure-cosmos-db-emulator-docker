import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it
} from 'vitest';

import {
    AzureCosmosDbEmulatorContainer,
    StartedAzureCosmosDbEmulatorContainer
} from '@testcontainers/azure-cosmosdb-emulator';
import {
    AzuriteContainer,
    StartedAzuriteContainer,
} from '@testcontainers/azurite';

import { CosmosClient, DatabaseResponse, PartitionKeyKind } from '@azure/cosmos';

import { getCosmosContainer, setCosmosClient } from './dal/CosmosClient';
import { Product } from './dto/Product';
import { handleCosmosDataFlow } from './index';

const testProducts: Product[] = [{
    id: '0123456789',
    name: 'Foxs Biscuits',
    description: 'Foxs Biscuits Fabulously Biscuit Selection 300G',
    Ean: '5010035065320'
},
{
    id: '9876543210',
    name: 'Chocolate Biscuits',
    description: 'Chocolate Biscuits Selection 150G',
    Ean: '5010035065301'
}];


function makeId(length: number): string {
    const chars = 'abcdefghijklmnopqrstuvwxyz';
    const array = new Uint8Array(length);
    crypto.getRandomValues(array);
    return Array.from(array, (byte) => chars[byte % chars.length]).join('');
}

async function setup(
    productDatabase: DatabaseResponse,
    cosmosData: any[]
): Promise<void> {
    const id = makeId(8);
    await productDatabase.database.containers.create({
        id: id,
        partitionKey: {
            kind: PartitionKeyKind.Hash,
            paths: ['/Ean'],
        },
    });

    process.env.cosmos_product_database = 'handleCosmosDataFlow';
    process.env.cosmos_product_container = id;

    for (const item of cosmosData) {
        await getCosmosContainer().items.create(item);
    }
}

describe('handleCosmosDataFlow', () => {
    let azurite: StartedAzuriteContainer;
    let cosmos: StartedAzureCosmosDbEmulatorContainer;
    let productDatabase: DatabaseResponse;

    beforeAll(async () => {
        azurite = await new AzuriteContainer(
            'mcr.microsoft.com/azure-storage/azurite:latest',
        ).start();
        cosmos = await new AzureCosmosDbEmulatorContainer(
            'mcr.microsoft.com/cosmosdb/linux/azure-cosmos-emulator:vnext-EN20250731',
        ).start();
        const cosmosClient = new CosmosClient(cosmos.getConnectionUri());
        setCosmosClient(cosmosClient);

        productDatabase = await cosmosClient.databases.create({
            id: 'handleCosmosDataFlow',
        });
    });

    afterAll(async () => {
        await azurite.stop();
        await cosmos.stop();
    });

    it('successfully handle Cosmos data flow', async () => {
        // Arrange 
        await setup(productDatabase, testProducts);

        // Act
        const product = await handleCosmosDataFlow(testProducts[0].id, testProducts[0].Ean);

        // Assert
        expect(product).toEqual(
            expect.objectContaining({
                ...testProducts[0],
                _etag: expect.any(String),
                _rid: expect.any(String),
                _ts: expect.any(Number),
            })
        );

        const { resources } = await getCosmosContainer()
            .items.readAll().fetchAll();

        expect(resources.length).toBe(1);
        expect(resources).toEqual([
            expect.objectContaining({
                ...testProducts[1],
                _etag: expect.any(String),
                _rid: expect.any(String),
                _ts: expect.any(Number),
            })
        ])
    });
});