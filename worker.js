import { httpServerHandler } from 'cloudflare:node';
import './server.js'; // calls app.listen()

export default httpServerHandler({ port: 65532 });