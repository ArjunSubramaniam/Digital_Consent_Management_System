require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const { app } = require('./app');

const PORT = Number(process.env.PORT || 3000);

function tryListen(port) {
  const server = app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`Server running on http://localhost:${port}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`Port ${port} in use, trying ${port + 1}...`);
      tryListen(port + 1);
    } else {
      throw err;
    }
  });
}

tryListen(PORT);

