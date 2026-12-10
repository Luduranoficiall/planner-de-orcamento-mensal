# Arquitetura do Planner de Orçamento Mensal

Eu desenhei este produto como aplicação estática original em HTML, CSS e JavaScript puros. A escolha é deliberada: deploy simples em qualquer hospedagem estática, zero dependência em tempo de execução, abertura rápida no celular e nenhum servidor recebendo dado financeiro.

## Camadas

1. `assets/core.js` concentra as regras puras e testáveis. O mesmo arquivo roda no navegador e no Node, sem cópia da lógica nos testes.
2. `assets/app.js` traduz eventos da tela em chamadas ao núcleo e monta o DOM com `textContent`. Texto digitado pelo usuário nunca vira HTML.
3. `index.html` declara estrutura, formulários e Content Security Policy fechada, com scripts e estilos apenas da própria origem e `connect-src 'none'`.
4. `assets/styles.css` cuida do visual preto e dourado, dos pontos de quebra, do foco visível e da folha de impressão.

## Modelo de dados

```json
{
  "version": 1,
  "months": {
    "2026-12": {
      "incomeCents": 450000,
      "limits": { "Alimentação": 90000 },
      "entries": [
        { "id": "identificador", "description": "Mercado", "category": "Alimentação", "amountCents": 25000, "date": "2026-12-10" }
      ]
    }
  }
}
```

A chave do mês usa ano e mês com zero à esquerda, o que torna ordenação e virada de ano operações simples e sem fuso horário. Eu não uso objeto de data para guardar o mês, porque fuso não pode deslocar um lançamento financeiro. A conferência de data usa UTC só para validar o calendário.

Dinheiro é centavo inteiro em todas as camadas. Percentual é derivado apenas para exibição e alerta, nunca fonte de verdade. Totais são recalculados a cada leitura a partir de renda, tetos e lançamentos, então não existe total salvo capaz de divergir dos dados.

## Regras de alerta

- Realizado maior que teto positivo: estourado, com excesso em centavos.
- Realizado a partir de 80 por cento do teto e ainda dentro dele: atenção.
- Gasto em categoria sem teto: estado próprio, para não fingir que está tudo certo.
- Soma dos tetos maior que a renda positiva: aviso de plano acima da renda.
- Sobra ou falta é renda menos realizado. Folga do planejamento é planejado menos realizado. São números diferentes e a tela nomeia cada um.

## Cópia do mês anterior

Eu copio somente renda e tetos. Gastos realizados pertencem ao mês em que aconteceram e nunca são clonados. Se o mês atual já tiver planejamento, a tela pede confirmação antes de substituir e preserva os lançamentos atuais.

## Persistência e recuperação

A chave é versionada. Na leitura e na gravação, o estado passa por saneamento: meses fora do formato, categorias desconhecidas, valores negativos, datas impossíveis e lançamentos inválidos são descartados. JSON quebrado volta para estado vazio sem travar a página. Falha de cota do navegador vira mensagem clara na tela.

Não há criptografia local anunciada. `localStorage` é armazenamento do navegador, acessível a quem usa o aparelho desbloqueado. A proteção real deste desenho é não enviar dado para rede, não aceitar HTML do usuário e oferecer CSV para cópia sob controle da pessoa.

## CSV e impressão

O CSV usa ponto e vírgula, decimal com vírgula, aspas escapadas e marca de ordem de bytes no download para acentos abrirem bem. Texto começando com caractere de fórmula recebe proteção antes de entrar na planilha. A impressão esconde formulários e ações e mantém resumo, comparativo, lançamentos e identificação da Luduranoficiall.

## Acessibilidade

Cada campo tem rótulo ligado, a navegação por teclado tem foco visível, mensagens usam região viva, botões de linha nomeiam o lançamento e as barras expõem valor de progresso. Cor nunca é o único sinal: a situação também aparece escrita.

## Testes e deploy

`node tests/test.js` roda sem instalar pacote algum. O deploy é a pasta do repositório como site estático, com `index.html` na raiz. Não há variável de ambiente, chave, banco ou etapa de compilação.

## Evolução possível

Se um cliente contratar uma edição maior, eu posso acrescentar categorias próprias, importação do CSV, comparação entre meses e sincronização com conta. Nada disso está prometido nesta edição, e sincronização exigiria desenho próprio de autenticação, LGPD e retenção antes de qualquer venda.
