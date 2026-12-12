# The Axuléia Awards 2027

[Site](https://gameawards.github.io/TAA2027/) · [Nomeados](https://gameawards.github.io/TAA2027/#nomeados) · [Categorias](https://gameawards.github.io/TAA2027/#categorias)

O GitHub Pages publica a pasta `docs` da branch `main`. Para visualizar localmente, execute `python3 -m http.server 8080 --directory docs` e abra http://localhost:8080/.

## Votação de teste

A edição oficial permanece fechada. Há cinco opções fictícias em cada uma das 16 categorias. Cada conta pode alterar ou retirar seu voto. O painel permite exportar a contagem por opção em CSV. Os números das categorias e dos avatares são persistentes. Mantenha a ordem dos registros em categorias.js e perfil.js ao atualizar a arte ou os nomes.

Enquanto o provedor Discord estiver desativado ou indisponível, o site oferece acesso ao teste anterior. Nenhum perfil ou voto anterior foi importado.

## Ativação do Discord e Supabase

1. O banco do Axuléia já está configurado. Apenas para uma instalação nova, execute `supabase/01-setup.sql` uma vez no SQL Editor. Confira se as tabelas têm RLS habilitado. Não permita autenticação anônima. Habilite apenas o provedor Discord para a votação.
2. Em Authentication → URL Configuration, defina a URL do site e o redirecionamento permitido como `https://gameawards.github.io/TAA2027/`. Evite curingas. No painel do provedor Discord, copie a URL de callback.
3. No [Discord Developer Portal](https://discord.com/developers/applications), crie uma aplicação. Em OAuth2 → Redirects, adicione `https://ttukitkvrlruqldokftk.supabase.co/auth/v1/callback` e salve. Copie o Client ID e o Client Secret diretamente para o provedor Discord no Supabase, ative e salve. Não é necessário instalar um bot. O login não restringe os votos aos membros de um servidor.
4. Em `docs/config.js`, já estão configuradas somente a URL do projeto e a chave **publicável** do Supabase. Nunca coloque senhas, chaves secretas ou service_role no repositório.
5. Entre no site com a conta oficial. Confira a identidade na lista de usuários do Supabase. Copie seu UUID e substitua o marcador abaixo no SQL Editor privado, sem salvar o UUID no repositório.

```sql
insert into taa_private.host (account) values ('UUID-DA-CONTA-OFICIAL');
```

6. Confira o [teste](https://gameawards.github.io/TAA2027/?modo=teste) e a [apuração](https://gameawards.github.io/TAA2027/?modo=apuracao) em dois perfis distintos. Verifique a recusa de leitura dos resultados por uma conta comum e a substituição do voto por categoria. A autorização é feita no banco. Restrinja o acesso administrativo ao projeto.
7. Antes da votação oficial, crie uma eleição separada, com abertura e encerramento impostos pelo servidor. Os dados deste ambiente servem apenas para simulação.
