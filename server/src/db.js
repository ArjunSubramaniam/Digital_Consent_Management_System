require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const useMockDb = process.env.USE_MOCK_DB === 'true';

const db = useMockDb ? require('./mockDb') : require('./prisma');

module.exports = db;
