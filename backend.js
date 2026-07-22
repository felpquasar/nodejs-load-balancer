const http = require('http');



const porta = process.argv[2] || 4000;
const server = http.createServer((clienteReq, clienteRes) => {
  if (clienteReq.url === '/health') {
    clienteRes.writeHead(200, { 'Content-Type': 'text/plain' });
    clienteRes.end('OK\n');
    return;
}

setTimeout(() => {
    clienteRes.end('Servidor rodando na porta ' + porta + '\n');
  }, 1000);
});


server.listen(porta, () => {
  console.log('Servidor rodando na porta ' + porta);
})
