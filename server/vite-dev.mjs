import path from 'path';
import { createServer as createViteServer } from 'vite';

export async function createViteMiddleware({ root, template = 'index.html' }) {
    const vite = await createViteServer({
        root,
        server: { middlewareMode: true },
        appType: 'custom'
    });

    return {
        vite,
        templatePath: path.join(root, template)
    };
}
