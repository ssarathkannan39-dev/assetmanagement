const mongoose = require('../../server/node_modules/mongoose');

module.exports = async function globalTeardown() {
  await mongoose.connect(process.env.TEST_MONGO_URI);
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
};
