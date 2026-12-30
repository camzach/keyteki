const { init, listen } = require('./puzzleapp');

async function runPuzzleServer() {
    const server = await init({ isDeveloping: process.env.NODE_ENV !== 'production' });

    await listen(server.httpServer, process.env.PORT || 4000);

    return server;
}

runPuzzleServer().catch((err) => {
    console.error(err);
    process.exit(1);
});
