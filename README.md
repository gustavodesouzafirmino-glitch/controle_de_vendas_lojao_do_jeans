# Lojão do Jeans

Sistema web responsivo de gestão comercial com Supabase: produtos, estoque, PDV, caixa, vendas, comissões, pagamentos e investidores.

## Arquivos

- `index.html`: estrutura e carregamento.
- `styles.css`: identidade visual, responsividade e acessibilidade.
- `app.js`: telas, regras de interface e integração Supabase.
- `config.js`: URL e chave pública (anon/publishable) do Supabase.
- `REGRAS_DE_ACESSO_E_PAGAMENTO.md`: matriz de perfis e regras operacionais.
- `LIMITACOES_E_PROXIMOS_PASSOS.md`: pontos que dependem do backend e testes reais.

## Perfis e regras de negócio

- **Gerente:** visão geral e financeira completa, gestão de equipe, caixa, produtos, estoque e relatórios; pode editar qualquer produto.
- **Investidor:** visão financeira de todos os investidores e seletor para analisar cada um; pode cadastrar/editar produtos vinculados ao próprio investidor, sem editar produtos de outros.
- **Vendedor:** vê somente suas vendas e comissões; acompanha comissões por dia, semana, quinzena e mês, além dos pagamentos registrados.
- Uma conta pode continuar sendo `SELLER` ou `MANAGER` e também possuir vínculo de investidor. O vínculo é complementar e não substitui o perfil original.

## Investidor como dono de produtos

O investidor não precisa informar capital investido ou percentual societário. O cadastro solicita nome completo e e-mail. No produto, o gerente escolhe o investidor responsável; o próprio investidor, ao cadastrar produto, fica vinculado à sua conta. O relatório deve atribuir cada item vendido ao investidor do produto e calcular:

`líquido = valor da venda - custo - comissão`

Para vendas com produtos de investidores diferentes no mesmo carrinho, a função `read_sales` precisa devolver, em cada item, o `investor_id`, o valor líquido da linha, o custo da linha e a comissão da linha. O frontend não inventa rateios quando esses dados não existem.

## Pagamentos de vendedores

O cadastro da equipe define modelo de remuneração (`COMMISSION`, `FIXED`, `FIXED_COMMISSION` ou `DAILY`), frequência (`DAILY`, `WEEKLY`, `FORTNIGHTLY` ou `MONTHLY`) e valor combinado por período. O pagamento de diária multiplica o valor acordado pelo número de dias trabalhados informado pelo gerente no registro do pagamento. Comissões são consultadas separadamente por período.

## Configuração

1. Configure `supabaseUrl` e `supabaseAnonKey` em `config.js`.
2. Nunca coloque `service_role` no navegador.
3. O Supabase precisa ter as tabelas, RPCs, políticas RLS e Edge Function utilizadas pelo `app.js`.
4. Configure as URLs de autenticação e SMTP para convites.

## Segurança

As regras de interface não substituem autorização no banco. As políticas RLS e RPCs devem impedir que vendedores leiam vendas/comissões de terceiros e que investidores alterem produtos de outros investidores. Consulte `REGRAS_DE_ACESSO_E_PAGAMENTO.md` e `LIMITACOES_E_PROXIMOS_PASSOS.md`.
