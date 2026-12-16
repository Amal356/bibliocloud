// Stockage MongoDB : utilisé en Docker / Kubernetes (variable MONGO_URL).
const { MongoClient, ObjectId } = require('mongodb');

function toNotification(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return { id: _id.toString(), ...rest };
}

function createMongoStore(mongoUrl, dbName = 'notifications') {
  const client = new MongoClient(mongoUrl);
  let collection;

  return {
    async init() {
      await client.connect();
      collection = client.db(dbName).collection('notifications');
      await collection.createIndex({ userId: 1, createdAt: -1 });
    },
    async create({ userId, type, message, loanId }) {
      const doc = { userId: String(userId), type, message, loanId: loanId ?? null, read: false, createdAt: new Date().toISOString() };
      const { insertedId } = await collection.insertOne(doc);
      return toNotification({ _id: insertedId, ...doc });
    },
    async listByUser(userId) {
      const docs = await collection.find({ userId: String(userId) }).sort({ createdAt: -1 }).toArray();
      return docs.map(toNotification);
    },
    async findById(id) {
      if (!ObjectId.isValid(id)) return null;
      return toNotification(await collection.findOne({ _id: new ObjectId(id) }));
    },
    async markRead(id) {
      if (!ObjectId.isValid(id)) return null;
      const doc = await collection.findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: { read: true } },
        { returnDocument: 'after' }
      );
      return toNotification(doc);
    },
    async ping() {
      await client.db(dbName).command({ ping: 1 });
      return true;
    },
  };
}

module.exports = { createMongoStore };
