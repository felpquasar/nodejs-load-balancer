
const http = require('http');



const targets = [
  { host: 'localhost', port: 3001, healthy: true, conexoesAtivas: 0 },
  { host: 'localhost', port: 3002, healthy: true, conexoesAtivas: 0 },
];

let indice = 0;

    function checarSaude(target) {
    const req = http.get(`http://${target.host}:${target.port}/health`, (res) => {
        // o que você faz aqui, sabendo que a resposta chegou com sucesso?
        target.healthy = res.statusCode === 200;
        // dica: você tem acesso ao "target" inteiro aqui dentro, não só o resultado
    });

    req.on('error', () => {
        // e aqui, no caso de erro?
        target.healthy = false;
    });
}

    setInterval(() => {
        targets.forEach(checarSaude);
    }, 3000);
    checarSaude(targets[0]); // opcional: já checa os dois assim que o proxy sobe, sem esperar 3s
    checarSaude(targets[1]);

const server = http.createServer((clienteReq, clienteRes) => {

    
    const saudaveis = targets.filter((t) => t.healthy);
    if (saudaveis.length === 0) {
    clienteRes.writeHead(503, { 'Content-Type': 'text/plain' });
    clienteRes.end('Nenhum servidor disponível no momento');
    return; // importante: sai da função aqui, não continua tentando montar o proxyReq
}
    const target = saudaveis.reduce((menor, atual) => {
        return atual.conexoesAtivas < menor.conexoesAtivas ? atual : menor;
    });


    target.conexoesAtivas++;
    
    const proxyReq = http.request(
        {
            host: target.host,
            port: target.port,
            path: clienteReq.url,
            method: clienteReq.method,
        },
        (proxyRes) => {
            proxyRes.pipe(clienteRes);
            proxyRes.on('end', () => {
            target.conexoesAtivas--; // desce só quando a resposta terminou de ser repassada por completo
        });
        }
    );


    proxyReq.on('error', (err) => {
    target.conexoesAtivas--; // decrementa mesmo em caso de erro, para não travar o contador
    clienteRes.writeHead(502, { 'Content-Type': 'text/plain' });
    clienteRes.end('Erro ao falar com o backend: ' + err.message);
    
});
    proxyReq.end();
    
});

server.listen(5000, () => {
    console.log('Proxy rodando na porta 5000');
}



);










