const http = require('http');

for (let i = 0; i < 6; i++) {
    http.get('http://localhost:5000/', (res) => {
        let corpo = '';
        res.on('data', (chunk) => { corpo += chunk; });
        res.on('end', () => {
            console.log(`Requisição ${i} → ${corpo.trim()}`);
        });
    });
}