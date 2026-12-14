import { MongoMemoryServer } from 'mongodb-memory-server';

let server: MongoMemoryServer;

export async function setup() {
  server = await MongoMemoryServer.create();
  process.env.MONGODB_URI = server.getUri('hireloop-test');
}

export async function teardown() {
  await server?.stop();
}
