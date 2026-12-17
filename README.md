# Fluxen Radar

Prospecção B2B: encontre no Google Maps os comércios da sua cidade que ainda não têm site,
salve como leads e mande a primeira mensagem pelo WhatsApp.

Next.js 16 · Supabase · Stripe · Google Places · Claude (Anthropic).

## Rodar no computador

```bash
npm install
cp .env.example .env.local   # e preencha os valores
npm run dev                  # no Windows/PowerShell: npm.cmd run dev
```

## Banco de dados (Supabase)

No SQL Editor, rode os arquivos de `supabase/` nesta ordem (todos podem ser rodados de novo):

1. `schema.sql`
2. `02-abordagem.sql`
3. `03-planos.sql`
4. `04-asaas.sql` (só se já rodou antes; não é mais necessário)
5. `05-stripe.sql`
6. `06-acompanhamento.sql`

## Publicar na Vercel

1. Suba este repositório no GitHub (privado).
2. Na Vercel: Add New > Project > importe o repositório. As configurações padrão de Next.js servem.
3. Em Environment Variables, cadastre todas as variáveis de `.env.example` com os valores reais.
4. Deploy. Anote o endereço (ex.: `https://fluxen-radar.vercel.app`) ou ligue o seu domínio.
5. Depois do primeiro deploy:
   - **Supabase** > Authentication > URL Configuration: em *Site URL* coloque o endereço do site e
     em *Redirect URLs* adicione `https://SEU-DOMINIO/auth/callback`.
   - **Google Cloud** > Credenciais: na chave do navegador, permita `https://SEU-DOMINIO/*`.
   - **Stripe** > Desenvolvedores > Webhooks > Adicionar destino:
     URL `https://SEU-DOMINIO/api/webhooks/stripe`, eventos `invoice.paid`, `invoice.payment_failed`,
     `customer.subscription.updated`, `customer.subscription.deleted`, `payment_intent.succeeded`,
     `charge.refunded`, `charge.dispute.created`. Copie o segredo `whsec_...` para
     `STRIPE_WEBHOOK_SECRET` na Vercel e faça um novo deploy (Deployments > Redeploy).

## Segurança

- `.env.local` nunca vai para o GitHub (está no `.gitignore`).
- Chaves sem `NEXT_PUBLIC_` ficam só no servidor.
- Do Google, o banco guarda só o `place_id` das empresas (termos do Google Maps).
