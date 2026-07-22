const { spawn } = require('child_process');

// dica: chame spawn três vezes, uma pra cada processo que você quer subir
// não esqueça o { stdio: 'inherit' } em cada um, senão os logs somem

// backend na porta 3001
const processoBackend1 = spawn('node', ['backend.js', '3001', { stdio: 'inherit' }]);


// backend na porta 3002
const processoBackend2 = spawn('node', ['backend.js', '3002', { stdio: 'inherit' }]);

// proxy
const processoProxy = spawn('node', ['proxy.js', { stdio: 'inherit' }]);


console.log('Tudo subindo... Ctrl+C aqui encerra tudo junto.');


process.on('SIGINT', () => {
    console.log('\nEncerrando tudo...');
    processoBackend1.kill();
    processoBackend2.kill();
    processoProxy.kill();
    process.exit();
});