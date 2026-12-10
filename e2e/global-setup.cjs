const mongoose = require('../../server/node_modules/mongoose');
const Institution = require('../../server/models/Institution');
const User = require('../../server/models/User');

module.exports = async function globalSetup() {
  const uri = process.env.TEST_MONGO_URI;
  if (!uri || !new URL(uri).pathname.toLowerCase().includes('test')) {
    throw new Error('TEST_MONGO_URI must name a dedicated test database.');
  }

  await mongoose.connect(uri);
  await mongoose.connection.dropDatabase();
  const institution = await Institution.create({ name: 'Browser Test Institution', code: 'BROWSE' });
  await User.create({
    name: 'Browser Test Admin',
    email: 'browser-admin@test.invalid',
    password: 'BrowserTest!234',
    role: 'admin',
    institution: institution._id,
    institutions: [institution._id],
    menuAccess: ['dashboard', 'all-assets', 'add-asset'],
  });
  await User.create({
    name: 'Browser Test Member',
    email: 'browser-member@test.invalid',
    password: 'BrowserTest!234',
    role: 'asset_user',
    institution: institution._id,
    institutions: [institution._id],
    menuAccess: ['my-assets'],
  });
  await mongoose.disconnect();
};
