<div align="center">

<p>
<a href="https://cdn.jsdelivr.net/gh/okisantt/epi-sentinel@main/docs/demo.mp4"><picture>
<source media="(prefers-reduced-motion: reduce)" srcset="docs/bloqueio.webp">
<img src="docs/demo.webp" width="100%" alt="Demonstração do EPI Sentinel: login, painel, entrega bloqueada por CA vencido, entrega registrada e trilha de auditoria conferida">
</picture></a>
</p>

# EPI Sentinel

**Controle de EPIs com estoque, validade do CA, entregas, inspeções<br>e uma trilha de auditoria que acusa qualquer alteração.**

[Vídeo (24 s)](https://cdn.jsdelivr.net/gh/okisantt/epi-sentinel@main/docs/demo.mp4) &nbsp;|&nbsp; [Telas](#telas) &nbsp;|&nbsp; [Como rodar](#como-rodar) &nbsp;|&nbsp; [Segurança](#segurança) &nbsp;|&nbsp; [Limites](#limites) &nbsp;|&nbsp; [In English](#in-english)

![Next.js 16](https://img.shields.io/badge/Next.js_16-000?logo=nextdotjs) ![React 19](https://img.shields.io/badge/React_19-20232a?logo=react) ![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-003b57?logo=sqlite&logoColor=white) [![CI](https://github.com/okisantt/epi-sentinel/actions/workflows/ci.yml/badge.svg)](https://github.com/okisantt/epi-sentinel/actions/workflows/ci.yml)

</div>

## O problema

Em muita empresa o controle de EPI ainda é uma planilha ou uma ficha de papel. Aí fica difícil responder às três perguntas de toda auditoria: quem recebeu, se o Certificado de Aprovação (CA) estava válido no dia e se alguém mexeu no registro depois.

## O que o sistema faz

- **Barra a entrega errada.** EPI com CA vencido ou sem estoque não sai, e a tela diz o que corrigir.
- **Avisa antes de virar problema.** O painel mostra CA vencendo em 7 e 30 dias, troca atrasada e estoque abaixo do mínimo.
- **Guarda a história de cada pessoa.** A ficha de fornecimento da NR-6 sai pronta para imprimir e assinar.
- **Registra inspeções.** Cada não conformidade fica aberta até alguém descrever a correção.
- **Prova que o histórico é o mesmo.** Um botão confere a trilha inteira e aponta o primeiro registro alterado.
- **Separa quem pode o quê.** Administrador, técnico e auditor, este só com leitura.

## Telas

<table>
<tr>
<td width="50%" valign="top"><img src="docs/painel.webp" alt="Painel com indicadores, alertas e entregas por mês"><br><sub><b>Painel.</b> O que vence, o que falta e quanto custou por centro de custo.</sub></td>
<td width="50%" valign="top"><img src="docs/bloqueio.webp" alt="Formulário de entrega recusando um protetor facial com CA vencido"><br><sub><b>Entrega bloqueada.</b> A regra vale no servidor, não só na tela.</sub></td>
</tr>
<tr>
<td valign="top"><img src="docs/auditoria.webp" alt="Trilha de auditoria com o aviso de trilha íntegra"><br><sub><b>Auditoria.</b> Cada linha carrega o selo da anterior.</sub></td>
<td valign="top"><img src="docs/ficha.webp" alt="Ficha de controle de EPI de um colaborador, pronta para impressão"><br><sub><b>Ficha NR-6.</b> Uma por pessoa, com CA, datas e devoluções.</sub></td>
</tr>
<tr>
<td valign="top"><img src="docs/epis.webp" alt="Lista de EPIs com CA, validade, estoque e custo"><br><sub><b>EPIs.</b> Filtros por validade do CA e por estoque.</sub></td>
<td valign="top"><img src="docs/inspecoes.webp" alt="Inspeções com itens conformes e não conformes"><br><sub><b>Inspeções.</b> A pendência só fecha com a correção descrita.</sub></td>
</tr>
</table>

<div align="center">
<img src="docs/celular-dashboard.webp" width="260" alt="Painel no celular"> &nbsp; <img src="docs/celular-epis.webp" width="260" alt="Lista de EPIs no celular">
</div>

## Como rodar

Precisa do Node.js 22.13 ou mais novo. Não precisa instalar banco de dados.

```bash
git clone https://github.com/okisantt/epi-sentinel.git
cd epi-sentinel
npm install
cp .env.example .env.local   # no Windows: copy .env.example .env.local
npm run dev
```

Abra <http://localhost:3000> e clique em **Criar dados de demonstração**. Depois entre com um destes acessos:

| Perfil | E-mail | Senha | Pode |
| --- | --- | --- | --- |
| Administrador | `admin@episentinel.com` | `admin123` | tudo, inclusive criar acessos |
| Técnico | `tecnico@episentinel.com` | `tecnico123` | entregar, devolver, inspecionar |
| Auditor | `auditor@episentinel.com` | `auditor123` | ler, exportar e conferir a trilha |

Sem `DEMO_MODE=1`, a primeira tela pede para criar o administrador de verdade. As pessoas e os números de CA da demonstração são fictícios.

## Segurança

| O que protege | Como | Onde está |
| --- | --- | --- |
| Histórico alterado | Registros em cadeia com HMAC-SHA256, chave fora do banco, e gatilhos que recusam `UPDATE` e `DELETE` | [`audit.ts`](src/server/audit.ts), [`schema.ts`](src/server/schema.ts) |
| Senha vazada | scrypt com sal e custo gravados junto do hash | [`auth.ts`](src/server/auth.ts) |
| Tentativa e erro no login | 5 erros por e-mail ou 30 por endereço em 15 minutos, com a mesma resposta e o mesmo tempo para e-mail inexistente | [`auth.ts`](src/server/auth.ts) |
| Sessão copiada do banco | Só o SHA-256 do token é guardado; cookie `HttpOnly` e `SameSite=Strict`, válido por 8 horas | [`auth.ts`](src/server/auth.ts), [`session.ts`](src/server/session.ts) |
| Rota sem autenticação | Todo endpoint passa pelo mesmo invólucro, que confere origem, sessão, perfil e corpo | [`http.ts`](src/server/http.ts) |
| Fórmula escondida no CSV | Texto que começa com `=`, `+`, `-` ou `@` vai para o Excel como texto | [`reports.ts`](src/server/reports.ts) |
| Script de fora na página | Content-Security-Policy que só aceita a própria origem | [`next.config.ts`](next.config.ts) |

## Decisões

- **SQLite embutido no Node.** Um arquivo, nenhum serviço para manter. O custo é claro: um servidor só.
- **Datas como `AAAA-MM-DD` no fuso do Brasil.** Em UTC, uma entrega às 21h30 cairia no dia seguinte e mudaria o vencimento.
- **A entrega guarda o CA e o custo do dia.** Se o cadastro mudar depois, a ficha antiga continua dizendo a verdade.
- **Dinheiro em centavos inteiros.** Sem erro de arredondamento no custo por setor.
- **Regra fora da tela.** As regras vivem em `src/server`, e a interface e os testes usam as mesmas funções.

## Testes

```bash
npm test          # 33 testes: entregas, estoque, login, perfis, trilha e CSV
npm run lint
npm run typecheck
npm run build
```

Os testes rodam com um banco real em memória. Entre os casos: adulterar um registro direto no banco e ver a conferência apontar a linha certa, receber pedido de outro site com sessão válida e entregar um EPI no último dia do CA. A mesma sequência roda no GitHub Actions a cada push.

## Estrutura

```text
src/
  app/          páginas e rotas da API (Next.js App Router)
  components/   menu, tabelas, formulários, gráficos
  lib/          formatação, rótulos e tipos usados nos dois lados
  server/       regras, banco, login, auditoria e relatórios
tests/          um arquivo por assunto
```

## Limites

- Feito para uma empresa em um servidor. Não há separação entre várias empresas.
- A cadeia acusa alteração, inserção e remoção no meio. Se alguém com acesso ao arquivo apagar os **últimos** registros, só dá para perceber comparando com o último selo, que a tela mostra para ser guardado fora do sistema.
- A assinatura é no papel. A NR-6 aceita registro eletrônico, mas a adequação de cada empresa deve ser validada por quem responde pela segurança do trabalho.
- O limite de login por endereço usa o cabeçalho `X-Forwarded-For`. Em produção, coloque um proxy na frente (Nginx, Caddy). Sem ele, quem ataca pode trocar o cabeçalho, e sobra o limite por e-mail.
- Não envia e-mail de alerta.

## In English

EPI Sentinel tracks personal protective equipment (EPI, in Brazilian Portuguese): stock, certificate expiry, deliveries, returns and field inspections. Expired equipment cannot be handed out, every worker has a printable record as required by the Brazilian NR-6 standard, and each action goes into an HMAC-chained audit trail that points to the first altered entry. Built with Next.js, TypeScript and the SQLite that ships with Node, so there is no database to install. The interface is in Brazilian Portuguese.
