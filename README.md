# Taxímetro PT

PWA para estimar o preço de uma viagem de táxi em Portugal com base no
tarifário oficial e no trânsito em tempo real (Google Directions API).

## Funcionalidades

- Cálculo de tarifas T1–T4 com **split por troço**: cada parte da rota é
  classificada por concelho (T1/T2 dentro do concelho da praça, T3/T4 fora) e
  pela janela horária atravessada (diurno/noturno, fim-de-semana, feriado fixo).
- **Retorno em vazio** somado automaticamente quando a viagem termina noutro
  concelho (km de regresso à praça à tarifa extra-concelho da hora de chegada).
- Distância e duração obtidas da Google Directions API com `traffic_model=best_guess`.
- Estimativa do tempo em marcha lenta (cobra ao preço/hora de espera).
- Suplementos de bagagem e contratação telefónica.
- Instalável como PWA (manifest + service worker).
- Pronto para empacotar em app iOS via Capacitor numa fase seguinte.

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript
- Google Maps Directions API (proxied por uma route handler para esconder a chave)

## Setup

```bash
npm install
cp .env.example .env.local
# preenche GOOGLE_MAPS_API_KEY
npm run dev
```

Abre <http://localhost:3000>.

### Chaves Google

1. Cria um projeto na Google Cloud Console.
2. Ativa as APIs **Directions API** e (opcional) **Places API**.
3. Cria uma chave restrita por IP/domínio e coloca em `GOOGLE_MAPS_API_KEY`.

## Tarifário

Os valores aplicados encontram-se em [`lib/tariffs.ts`](lib/tariffs.ts) e
seguem a convenção tarifária DGAE / ANTRAL / FPT em vigor desde 01/2024
(com revisão em 06/2024). Identificação técnica de viaturas:
**Portaria n.º 451/2023**. Antes de produção devem ser confirmados em
<https://www.gov.pt>.

## Concelhos (CAOP)

A app aplica T1/T2 vs. T3/T4 (dentro/fora do concelho da praça) e o retorno
em vazio com base nos polígonos administrativos da **Carta Administrativa
Oficial de Portugal (CAOP)**. O ficheiro já está incluído no repo:

```
data/concelhos.geojson    # 308 concelhos, ~650 KB
```

Origem: <https://github.com/nmota/caop_GeoJSON> (`Portugal_Municipalities.geojson`),
gerado pela DGT via WFS. Simplificado para reduzir tamanho com:

```bash
npx mapshaper Portugal_Municipalities.geojson \
  -filter-fields Concelho,Distrito \
  -simplify 8% keep-shapes \
  -o format=geojson precision=0.00001 data/concelhos.geojson
```

Para actualizar à versão CAOP mais recente, descarregar da DGT
(<https://www.dgterritorio.gov.pt>) e repetir o comando acima.

## Feriados

`lib/holidays.ts` inclui apenas os feriados nacionais **fixos**. Feriados
móveis (Sexta-Santa, Páscoa, Corpo de Deus, Carnaval) ainda não são considerados.

## Roadmap

- [ ] Autocomplete de moradas com Places API.
- [ ] Feriados móveis (Páscoa, Corpo de Deus, Carnaval).
- [ ] Cálculo de portagens (Via Verde).
- [ ] App iOS via Capacitor partilhando o mesmo código.
- [ ] Histórico de viagens (offline, IndexedDB).

## Licença

MIT
