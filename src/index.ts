import { getCosmosContainer } from "./dal/CosmosClient";
import { Product } from "./dto/Product";

export async function handleCosmosDataFlow(id: string, partitionKey: string): Promise<Product | void> {
    const { resource: product } =
        await getCosmosContainer().item(id, partitionKey).read();

    await upsertProduct(product, { description: "changed-description" })

    const querySpec = {
        query: 'SELECT * FROM c WHERE c.Type = @Type ORDER BY c.Ean',
        parameters: [{ name: '@Type', value: 'CTS' }],
    };

    await getCosmosContainer().items
        .query(querySpec).fetchAll();

    if (product) {
        await deleteProductById(id, partitionKey);
        return product;
    }

    console.log(`No product found with id: ${id}`);
}

async function deleteProductById(id: string, partitionKey: string): Promise<void> {
    await getCosmosContainer().item(id, partitionKey).delete();
}

async function upsertProduct(item: Product, changedProperties: Partial<Product>): Promise<void> {
    await getCosmosContainer().items.upsert({
        ...item,
        ...changedProperties
    });
}