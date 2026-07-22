# Load Balancer em Node.js — Implementação do Zero

> Estudo de caso: construção de um load balancer HTTP funcional, sem frameworks, para aprofundar o entendimento prático dos conceitos por trás de serviços como o AWS Elastic Load Balancer (ALB/NLB).

## Contexto e motivação

Este projeto nasceu durante meus estudos para a certificação **AWS Cloud Practitioner**. Ao estudar o funcionamento do Elastic Load Balancer, percebi que entendia os conceitos na teoria (Target Groups, Health Checks, algoritmos de roteamento), mas não tinha certeza se conseguiria implementá-los na prática.

Decidi então construir uma versão simplificada de um load balancer usando apenas o módulo `http` nativo do Node.js — sem Express, sem bibliotecas de proxy prontas — justamente para não esconder nenhum detalhe de como a distribuição de tráfego, os health checks e o failover realmente funcionam por baixo dos panos.

## O que o projeto faz

Um load balancer HTTP que:

- Distribui requisições entre múltiplos servidores de backend
- Verifica a saúde de cada servidor periodicamente (health check ativo) e remove automaticamente os que caíram
- Faz failover automático: se um servidor cai, o tráfego é redirecionado para os demais sem intervenção manual
- Suporta dois algoritmos de distribuição, com comportamentos observáveis e testados:
  - **Round-robin** — distribui em sequência fixa entre os servidores saudáveis
  - **Least connections** — direciona cada requisição para o servidor com menos conexões ativas no momento, reagindo à carga real em vez de seguir uma ordem cega
- Sobe todo o ambiente (backends + load balancer) com um único comando, via orquestração de processos

## Arquitetura

```
                        ┌─────────────────┐
   Cliente  ──────────► │  Load Balancer   │
                        │   (porta 5000)   │
                        └────────┬─────────┘
                                 │
                 ┌───────────────┼───────────────┐
                 ▼               ▼               ▼
          ┌───────────┐   ┌───────────┐   ┌────────────┐
          │ Backend 1 │   │ Backend 2 │   │ Health Check│
          │ :3001     │   │ :3002     │   │ (a cada 3s) │
          └───────────┘   └───────────┘   └────────────┘
```

O load balancer mantém em memória uma lista de *targets* (servidores de backend), cada um com:

```javascript
{ host: 'localhost', port: 3001, healthy: true, conexoesAtivas: 0 }
```

Todo o comportamento do sistema — escolha de servidor, failover, distribuição de carga — gira em torno de manter essa estrutura atualizada e consultá-la a cada requisição.

## Estrutura dos arquivos

| Arquivo | Responsabilidade |
|---|---|
| `backend.js` | Servidor de backend simulado. Recebe uma porta por argumento de linha de comando, expõe `/health` e simula tempo de processamento. |
| `proxy.js` | O load balancer em si: recebe requisições, escolhe um backend saudável e repassa a requisição via proxy HTTP. |
| `start.js` | Orquestra a subida de todos os processos (backends + load balancer) com um único comando, usando `child_process.spawn`. |
| `dispara.js` | Script de teste que dispara múltiplas requisições simultâneas para observar a distribuição de carga entre os backends. |

## Como executar

```bash
# Sobe os backends e o load balancer de uma vez
node start.js

# Em outro terminal, testa a distribuição de carga
node dispara.js

# Ou testa manualmente uma requisição
curl http://localhost:5000/
```

Para observar o failover: derrube um dos backends com `Ctrl+C` e aguarde o próximo ciclo de health check (3 segundos). As próximas requisições devem ser direcionadas automaticamente apenas para os servidores restantes.

## Decisões de design e principais aprendizados

**Por que não usar Express ou uma lib de proxy pronta?**
O objetivo do projeto não era ter um load balancer pronto para produção, e sim entender cada peça que normalmente fica escondida atrás de uma biblioteca. Usar `http.request` e `.pipe()` diretamente obrigou a lidar explicitamente com streams, tratamento de erro de conexão e repasse de dados — problemas que uma lib abstrairia, mas que valia a pena enfrentar para o aprendizado.

**Health check: verificação passiva vs. ativa**
O sistema combina duas estratégias: uma verificação **ativa e periódica** (`setInterval` batendo em `/health` a cada 3 segundos) e uma verificação **reativa** (quando uma requisição real falha, o servidor é marcado como não saudável imediatamente, sem esperar o próximo ciclo). A segunda camada reduz a janela de tempo em que o load balancer continuaria enviando tráfego para um servidor que acabou de cair.

**O cuidado com contadores de estado concorrente**
A implementação do `least-connections` expôs um problema clássico de sistemas concorrentes: o contador de conexões ativas de cada servidor precisa ser incrementado exatamente uma vez ao escolher o alvo, e decrementado exatamente uma vez em **todo** caminho de saída possível — tanto no sucesso (quando o `.pipe()` termina) quanto no erro (quando a conexão falha). Um decremento esquecido em qualquer um dos caminhos faz o contador "vazar" e distorce a decisão do algoritmo ao longo do tempo.

**Round-robin com filtro de saudáveis**
Um erro sutil apareceu ao combinar round-robin com a filtragem de servidores saudáveis: o índice de rotação precisa usar o tamanho do array **já filtrado**, não o array original — caso contrário, o `%` (módulo) pode gerar um índice fora dos limites do array filtrado, especialmente quando servidores caem e o pool saudável encolhe.

## Mapeamento com conceitos da AWS

| Neste projeto | Equivalente na AWS |
|---|---|
| Array `targets` | Target Group (conjunto de instâncias que recebem tráfego) |
| `checarSaude()` rodando em `setInterval` | Health Check configurável do ALB/NLB |
| `http.createServer` do load balancer | Listener (porta e protocolo de entrada) |
| Algoritmos round-robin / least-connections | Algoritmos de roteamento do ALB (o ALB usa, por padrão, uma variação de least-outstanding-requests) |
| Remoção automática de servidor não saudável | Comportamento de remoção de instância do pool no Target Group |

## Próximos passos

- Implementar os algoritmos `weighted` (distribuição proporcional a um peso configurado por servidor) e `ip-hash` (sessões persistentes / sticky sessions)
- Adicionar um endpoint `/stats` no load balancer para observabilidade em tempo real do estado de cada servidor
- Persistir métricas de requisições para análise histórica

## Tecnologias

Node.js puro (módulos nativos `http` e `child_process`) — sem dependências externas, por escolha deliberada de projeto.

---

**Autor:** Felipe — Graduado em Ciência da Computação (IFMA Campus Caxias). Projeto desenvolvido como estudo prático complementar à certificação AWS Cloud Practitioner.
