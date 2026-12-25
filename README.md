# The Axuléia Awards 2027

[Site](https://gameawards.github.io/TAA2027/) · [Nomeados](https://gameawards.github.io/TAA2027/#nomeados) · [Categorias](https://gameawards.github.io/TAA2027/#categorias)

O GitHub Pages publica a pasta `docs` da branch `main`. Para visualizar localmente, execute `python3 -m http.server 8080 --directory docs` e abra http://localhost:8080/.

## Indicações

A aba [Indicações](https://gameawards.github.io/TAA2027/#indicacoes) aceita até cinco jogos por categoria por conta Discord. A data de inclusão e a lembrança opcional ficam no quadro pessoal da conta. Cada alteração é salva no Supabase. Em **Indicações → Apuração**, a conta mestra consulta totais por jogo, encerra ou reabre as indicações e exporta o CSV integral. Ao combinar variantes de títulos, conte uma vez cada código por categoria e jogo dentro de um mesmo arquivo. Os códigos podem mudar entre exportações. A votação e as reviews são independentes.

Em **Reviews**, visitantes leem opiniões públicas. O autor autenticado pode excluir ou editar sua review. A conta mestra também pode remover reviews. Ao abrir o formulário pela indicação, o título e a lembrança são copiados para um rascunho editável. A publicação requer confirmação. Cada conta pode curtir, não curtir ou retirar sua reação.

## Editor e votação de 2027

Entre com a conta mestra pelo Discord e abra **Perfil → Editar nomeados**. Selecione uma categoria, solte as imagens nos cartões, ajuste o recorte, os nomes e a tipografia. Salve cada categoria e confira a prévia. Os votos de teste e a apuração anterior ficam separados da votação oficial.

Em **Produção**, abaixo de **Pior Jogo do Ano**, edite as fotos, os nomes e as funções. Confira o recorte em losango em **Ver prévia**. A publicação inclui os hosts na página Sobre, sem criar uma categoria de votação.

Em **Transmissão**, cole o endereço HTTPS público, teste e confirme a publicação do link. O botão **Assistir** passa a abrir a transmissão em nova aba. Remover o link restaura o aviso. A votação é independente.

Para lançar, confira as vagas em **Publicação**, abra a proteção, clique em **Publicar e abrir votação** e confirme. Vagas sem jogo continuam bloqueadas. O público vê a última versão publicada, mesmo que você faça novas alterações no editor. Republicar preserva votos oficiais. Evite substituir um jogo por outro editando seu nome, pois o voto acompanha o identificador do cartão. Para trocar um indicado, limpe a posição e crie outro cartão. O banco bloqueia a remoção de um jogo com votos oficiais.

Use **Apuração** no editor para consultar os resultados oficiais. **Publicação → Encerrar votação** mantém os jogos visíveis e bloqueia novos votos.

## Ativação do Discord e Supabase

1. O banco do Axuléia já está configurado. Apenas para uma instalação nova, execute os scripts 01 a 11 da pasta `supabase` uma vez, em ordem, no SQL Editor. Confira se as tabelas têm RLS habilitado. Não permita autenticação anônima. Habilite apenas o provedor Discord para a votação.
2. Em Authentication → URL Configuration, defina a URL do site e o redirecionamento permitido como `https://gameawards.github.io/TAA2027/`. Evite curingas. No painel do provedor Discord, copie a URL de callback.
3. No [Discord Developer Portal](https://discord.com/developers/applications), crie uma aplicação. Em OAuth2 → Redirects, adicione `https://ttukitkvrlruqldokftk.supabase.co/auth/v1/callback` e salve. Copie o Client ID e o Client Secret diretamente para o provedor Discord no Supabase, ative e salve. Não é necessário instalar um bot. O login não restringe os votos aos membros de um servidor.
4. Em `docs/config.js`, já estão configuradas somente a URL do projeto e a chave **publicável** do Supabase. Nunca coloque senhas, chaves secretas ou service_role no repositório.
5. Entre no site com a conta oficial. Confira a identidade na lista de usuários do Supabase. Copie seu UUID e substitua o marcador abaixo no SQL Editor privado, sem salvar o UUID no repositório.

```sql
insert into taa_private.host (account) values ('UUID-DA-CONTA-OFICIAL');
```

6. Verifique se apenas a conta mestra acessa o editor e a apuração. Restrinja o acesso administrativo ao projeto.

### Busca de jogos
A função Supabase `igdb` usa os segredos `IGDB_CLIENT_ID` e `IGDB_CLIENT_SECRET` de um aplicativo confidencial da Twitch com acesso ao IGDB. Configure ambos no painel de Edge Functions do Supabase. Nunca os coloque em docs. A função confere a sessão Discord e envia ao IGDB apenas o termo pesquisado. Sem as chaves ou em falhas temporárias, o formulário aceita texto livre e oferece uma amostra local marcada como teste, com arte enviada e imagens de cabeçalho da Steam. O CSV mantém a grafia e inclui o ID sugerido, que serve como pista para conferência. Somente IDs com prefixo igdb: são do catálogo externo.
