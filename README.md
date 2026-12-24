# Lojão do Jeans

Sistema web estático responsivo para GitHub Pages, integrado ao Supabase para autenticação, dados persistentes, autorização por RLS, imagens e operações comerciais.

## Requisitos

- Projeto Supabase.
- Navegador com acesso à internet (as bibliotecas Supabase JS e ExcelJS são carregadas por CDN).
- Supabase CLI para publicar a Edge Function de convites.

## Configuração do Supabase

1. Crie um projeto no [Supabase](https://supabase.com/).
2. No SQL Editor do painel, execute `supabase/migrations/202612240001_initial_schema.sql`.
3. Crie o primeiro usuário em **Authentication → Users → Add user**. Confirme o e-mail ou configure o SMTP primeiro.
4. No SQL Editor, promova esse usuário a gerente, substituindo e-mail e nome:

   ```sql
   update public.profiles
   set role = 'MANAGER', name = 'Nome do gerente', active = true
   where email = 'gerente@exemplo.com';
   ```

5. Em **Project Settings → API**, copie a Project URL e a chave `anon`/publishable para `config.js`. A chave pública é destinada ao navegador; nunca coloque uma `service_role` nesse arquivo.
6. Configure a autenticação em **Authentication → URL Configuration** com a URL publicada no GitHub Pages como Site URL e Redirect URL.
7. Para convites de vendedores e investidores, publique a Edge Function:

   ```powershell
   supabase login
   supabase link --project-ref SEU_PROJECT_REF
   supabase secrets set SUPABASE_SERVICE_ROLE_KEY=SUA_SERVICE_ROLE_KEY
   supabase functions deploy invite-user
   ```

   A `service_role` é usada somente pela função no servidor e não deve ser compartilhada ou inserida em arquivos do frontend. Configure também um provedor SMTP em **Authentication → SMTP Settings** para enviar convites.

## Publicação no GitHub Pages

1. Substitua os dois valores vazios em `config.js`.
2. Envie os arquivos do projeto e a pasta `supabase/` para a raiz do repositório GitHub.
3. Em **Settings → Pages**, escolha a branch principal e a pasta `/ (root)`.
4. Acesse a URL publicada. O catálogo é público; login e operações administrativas usam Supabase.

## Perfis e segurança

- **Gerente:** administração completa; somente gerente pode cancelar vendas, gerenciar funcionários, encerrar caixa e excluir/desativar produtos de qualquer proprietário.
- **Investidor:** painel e permissões individuais configuradas pelo gerente. Produto criado por investidor só pode ser editado ou desativado pelo próprio investidor, conforme permissões concedidas; gerente pode administrar todos.
- **Vendedor:** PDV, próprias vendas e comissões, sem leitura de custos e dados financeiros gerais.
- **Cliente:** catálogo público, carrinho em memória e criação persistente de pedido no Supabase; o envio da mensagem é confirmado pelo cliente no WhatsApp.

Desativar produto é uma exclusão lógica para preservar o histórico de vendas e movimentações. A autorização real está no banco (RLS e funções SQL), não apenas na interface. Não use a chave `service_role` no navegador.

## Observações

- Fotos de produtos são gravadas no Supabase Storage. Os pedidos são gravados no Supabase antes de abrir o link `wa.me`.
- Para publicar outro ambiente, atualize as URLs de autenticação e os valores públicos em `config.js`.
- A integração só estará operacional depois de aplicar a migração e inserir os dados corretos do projeto em `config.js`. Não há dados de demonstração embutidos.

## Atualização de manutenção (24/12/2026)

- O `app.js` foi consolidado para remover as cópias repetidas das funções e inicializar o cliente com `window.supabase` (biblioteca UMD carregada no `index.html`).
- O PDV passou a pesquisar também pela marca, ocultar variações sem estoque, impedir quantidades acima do saldo e validar valor recebido, desconto e troco antes de chamar `finalize_sale`.
- O relatório de vendas passou a exibir investidor, valor, custo, comissão e líquido, com filtro de investidor e exportação.
- A tela Equipe ganhou promoção para investidor por vínculo em `investors` e permissões adicionais, sem alterar `profiles.role`.
- A visão de investidores ganhou seletor para gerente e exibição de movimentos de aporte/distribuição.

**Atenção antes de publicar:** o ZIP recebido não continha a pasta `supabase/`, a migração SQL nem o código da função `finalize_sale` ou da Edge Function `invite-user`. Portanto, não foi possível confirmar os nomes e tipos exatos dos parâmetros RPC, a persistência do valor bruto recebido/troco ou as políticas RLS. A chamada atual de `finalize_sale` mantém `amount` como valor devido (não inclui o excedente entregue em dinheiro), pois enviar o valor recebido como pagamento faria o total dos pagamentos divergir do total da venda. Para persistir também o valor entregue e o troco, a função SQL precisa expor campos/parâmetros próprios.

Algumas telas que já eram referenciadas pelo roteador, mas não estavam implementadas no ZIP original (catálogo público, pedidos, usuários/permissões e histórico de atividades), exibem uma mensagem de indisponibilidade em vez de lançar erro. A validação realizada nesta entrega foi de sintaxe JavaScript e integridade do ZIP; não houve teste autenticado no navegador nem teste contra o banco Supabase.
