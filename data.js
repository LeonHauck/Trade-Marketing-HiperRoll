const PRODUCTS_DATA = [
    {
        "status":  "ATIVO",
        "name":  "ECONOMICO 30L",
        "id":  "economico-30l",
        "network":  "BAHAMAS"
    },
    {
        "status":  "ATIVO",
        "name":  "ECONOMICO 50L",
        "id":  "economico-50l",
        "network":  "BAHAMAS"
    },
    {
        "status":  "ATIVO",
        "name":  "BOBINA 20X30",
        "id":  "bobina-20x30",
        "network":  "BAHAMAS"
    },
    {
        "status":  "ATIVO",
        "name":  "ECONOMICO 100L",
        "id":  "economico-100l",
        "network":  "BAHAMAS"
    },
    {
        "status":  "ATIVO",
        "name":  "BOBINA 25X35",
        "id":  "bobina-25x35",
        "network":  "BAHAMAS JF"
    },
    {
        "status":  "ATIVO",
        "name":  "SACOLA 29X39",
        "id":  "sacola-29x39",
        "network":  "BAHAMAS JF"
    },
    {
        "status":  "ATIVO",
        "name":  "SACOLA 38X48",
        "id":  "sacola-38x48",
        "network":  "BAHAMAS JF"
    },
    {
        "status":  "ATIVO",
        "name":  "BOBINA 30X40",
        "id":  "bobina-30x40",
        "network":  "BAHAMAS JF"
    },
    {
        "status":  "ATIVO",
        "name":  "LIXO BAHAMAS 30L",
        "id":  "lixo-bahamas-30l",
        "network":  "BAHAMAS"
    },
    {
        "status":  "ATIVO",
        "name":  "LIXO BAHAMAS 50L",
        "id":  "lixo-bahamas-50l",
        "network":  "BAHAMAS"
    },
    {
        "status":  "ATIVO",
        "name":  "LIXO BAHAMAS 100L",
        "id":  "lixo-bahamas-100l",
        "network":  "BAHAMAS"
    },
    {
        "status":  "ATIVO",
        "name":  "ECONOMICO 15L",
        "id":  "economico-15l",
        "network":  "BARCELOS ATACADISTA"
    },
    {
        "status":  "ATIVO",
        "name":  "REFORCADO 100L",
        "id":  "reforcado-100l",
        "network":  "BARCELOS ATACADISTA"
    },
    {
        "status":  "ATIVO",
        "name":  "REFORCADO 200L",
        "id":  "reforcado-200l",
        "network":  "BARCELOS ATACADISTA"
    },
    {
        "status":  "ATIVO",
        "name":  "BRAMIL LIXO 15L",
        "id":  "bramil-lixo-15l",
        "network":  "BRAMIL"
    },
    {
        "status":  "ATIVO",
        "name":  "BRAMIL LIXO 30L",
        "id":  "bramil-lixo-30l",
        "network":  "BRAMIL"
    },
    {
        "status":  "ATIVO",
        "name":  "BRAMIL LIXO 50L",
        "id":  "bramil-lixo-50l",
        "network":  "BRAMIL"
    },
    {
        "status":  "ATIVO",
        "name":  "BRAMIL LIXO 100L",
        "id":  "bramil-lixo-100l",
        "network":  "BRAMIL"
    },
    {
        "status":  "ATIVO",
        "name":  "BRAMIL REFORCADO 50L",
        "id":  "bramil-reforcado-50l",
        "network":  "BRAMIL"
    },
    {
        "status":  "ATIVO",
        "name":  "BRAMIL REFORCADO 100L",
        "id":  "bramil-reforcado-100l",
        "network":  "BRAMIL"
    },
            {
        "status":  "ATIVO",
        "name":  "HIPERROLL 15L",
        "id":  "hiperroll-15l",
        "network":  "ATACADAO BA"
    },
    {
        "status":  "ATIVO",
        "name":  "HIPERROLL 30L",
        "id":  "hiperroll-30l",
        "network":  "ATACADAO BA"
    },
    {
        "status":  "ATIVO",
        "name":  "HIPERROLL 50L",
        "id":  "hiperroll-50l",
        "network":  "ATACADAO BA"
    },
    {
        "status":  "ATIVO",
        "name":  "HIPERROLL 100L",
        "id":  "hiperroll-100l",
        "network":  "ATACADAO BA"
    },
    {
        "status":  "ATIVO",
        "name":  "SACOLA VERDE 38X50",
        "id":  "sacola-verde-38x50",
        "network":  "ATACADAO BA"
    },
    {
        "status":  "ATIVO",
        "name":  "SACOLA VERDE 40X50",
        "id":  "sacola-verde-40x50",
        "network":  "ATACADAO BA"
    }
];

const STORES_DATA = [
    {
        "id":  "bahamas-36-emporio-bahamas-rondon-pacheco",
        "name":  "36 - EMPORIO BAHAMAS RONDON PACHECO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "economico-100l",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "status":  "pending",
        "currentStatus":  "pending"
    },
    {
        "id":  "atacadao-ba-16-atacadao-rotula",
        "name":  "16 ATACADAO - ROTULA",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "sacola-verde-38x50",
                           "sacola-verde-40x50",
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "currentStatus":  "pending"
    },
    {
        "id":  "bahamas-10-supermercado-bahamas-vicosa",
        "name":  "10 - SUPERMERCADO BAHAMAS VICOSA.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-30l",
                           "economico-50l",
                           "bobina-20x30",
                           "economico-100l",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bahamas-11-supermercado-bahamas-ponte-nova",
        "name":  "11 - SUPERMERCADO BAHAMAS PONTE NOVA.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-30l",
                           "bobina-20x30",
                           "economico-100l",
                           "economico-50l",
                           "bobina-25x35",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-12-bahamas-mix-jf-fabrica",
        "name":  "12 - BAHAMAS MIX JF FABRICA.",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-100l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "economico-30l",
                           "sacola-29x39",
                           "sacola-38x48",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-13-mercado-bahamas-jf-poco-rico",
        "name":  "13 - MERCADO BAHAMAS JF POCO RICO.",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bahamas-14-bahamas-mix-cataguases",
        "name":  "14 - BAHAMAS MIX CATAGUASES.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-30l",
                           "bobina-25x35",
                           "bobina-20x30",
                           "bobina-30x40",
                           "sacola-38x48",
                           "economico-50l",
                           "sacola-29x39",
                           "economico-100l",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-15-supermercado-bahamas-jf-independencia",
        "name":  "15 - SUPERMERCADO BAHAMAS JF INDEPENDENCIA.",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-30l",
                           "economico-100l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-17-bahamas-mix-uba-avenida",
        "name":  "17 - BAHAMAS MIX UBA AVENIDA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-30x40",
                           "economico-100l",
                           "economico-30l",
                           "sacola-29x39",
                           "bobina-25x35",
                           "economico-50l",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-18-mercado-bahamas-jf-grama",
        "name":  "18 - MERCADO BAHAMAS JF GRAMA.",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-19-bahamas-mix-ferreira-guimaraes",
        "name":  "19 - BAHAMAS MIX FERREIRA GUIMARAES",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-30l",
                           "bobina-20x30",
                           "economico-100l",
                           "bobina-30x40",
                           "bobina-25x35",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-88-bahapet-garden-ferreira-guimaraes",
        "name":  "88 - BAHAPET & GARDEN FERREIRA GUIMARAES",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-02-hiper-bahamas-sao-pedro",
        "name":  "02 - HIPER BAHAMAS SAO PEDRO",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-100l",
                           "economico-30l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "frequency": 2,
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-20-bahamas-mix-benfica",
        "name":  "20 - BAHAMAS MIX BENFICA.",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-100l",
                           "bobina-25x35",
                           "economico-30l",
                           "bobina-20x30",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-21-hiper-bahamas-getulio-vargas",
        "name":  "21 - HIPER BAHAMAS GETULIO VARGAS",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-30l",
                           "economico-100l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "frequency": 2,
        "lastVisit":  null
    },
    {
        "id":  "bahamas-23-supermercado-bahamas-alem-paraiba",
        "name":  "23 - SUPERMERCADO BAHAMAS ALEM PARAIBA.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-50l",
                           "economico-30l",
                           "economico-100l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-25-supermercado-bahamas-jf-teixeiras",
        "name":  "25 - SUPERMERCADO BAHAMAS JF TEIXEIRAS.",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-100l",
                           "economico-30l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-26-bahamas-mix-jf-salvaterra",
        "name":  "26 - BAHAMAS MIX JF SALVATERRA",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-100l",
                           "economico-30l",
                           "bobina-25x35",
                           "bobina-20x30",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-27-supermercado-bahamas-sao-joao-del-rei",
        "name":  "27 - SUPERMERCADO BAHAMAS SAO JOAO DEL REI.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-100l",
                           "economico-50l",
                           "bobina-20x30",
                           "economico-30l",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-28-bahamas-mix-barb",
        "name":  "28 - BAHAMAS MIX BARB.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-30l",
                           "economico-100l",
                           "economico-50l",
                           "bobina-30x40",
                           "bobina-20x30",
                           "bobina-25x35",
                           "sacola-38x48",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-3-supermercado-bahamas-barbacena",
        "name":  "3 - SUPERMERCADO BAHAMAS BARBACENA.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-50l",
                           "bobina-20x30",
                           "economico-30l",
                           "economico-100l",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-30-supermercado-bahamas-cataguases-2",
        "name":  "30 - SUPERMERCADO BAHAMAS CATAGUASES 2.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-50l",
                           "economico-30l",
                           "economico-100l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-32-bahamas-mix-uberlandia-j-pinheiro",
        "name":  "32 - BAHAMAS MIX UBERLANDIA J. PINHEIRO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-30x40",
                           "bobina-20x30",
                           "sacola-38x48",
                           "sacola-29x39",
                           "bobina-25x35",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-33-supermercado-bahamas-uberlandia-sta-rosa",
        "name":  "33 - SUPERMERCADO BAHAMAS UBERLANDIA STA ROSA.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-34-bahamas-mix-muriae",
        "name":  "34 - BAHAMAS MIX MURIAE.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "bobina-20x30",
                           "economico-50l",
                           "bobina-30x40",
                           "economico-30l",
                           "sacola-38x48",
                           "economico-100l",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-35-bahamas-mix-leopoldina",
        "name":  "35 - BAHAMAS MIX LEOPOLDINA.",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "economico-50l",
                           "sacola-38x48",
                           "economico-100l",
                           "bobina-30x40",
                           "economico-30l",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-38-supermercado-bahamas-uberlandia-granada",
        "name":  "38 - SUPERMERCADO BAHAMAS UBERLANDIA GRANADA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-100l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-39-bahamas-mix-uberlandia-aeroporto",
        "name":  "39 - BAHAMAS MIX UBERLANDIA AEROPORTO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "sacola-29x39",
                           "bobina-30x40",
                           "bobina-20x30",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-4-mercado-bahamas-jf-sta-luzia",
        "name":  "4 - MERCADO BAHAMAS JF STA LUZIA.",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-40-bahamas-mix-uba",
        "name":  "40 - BAHAMAS MIX UBA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "bobina-20x30",
                           "bobina-30x40",
                           "economico-50l",
                           "economico-100l",
                           "economico-30l",
                           "sacola-38x48",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-42-bahamas-mix-alem-paraiba",
        "name":  "42 - BAHAMAS MIX ALEM PARAIBA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "economico-30l",
                           "economico-100l",
                           "bobina-30x40",
                           "bobina-20x30",
                           "economico-50l",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-43-bahamas-mix-sao-joao-del-rei",
        "name":  "43 - BAHAMAS MIX SAO JOAO DEL REI",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "bobina-20x30",
                           "economico-30l",
                           "bobina-30x40",
                           "economico-100l",
                           "sacola-38x48",
                           "economico-50l",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-44-bahamas-mix-uberaba-nsra-do-desterro",
        "name":  "44 - BAHAMAS MIX UBERABA NSRA DO DESTERRO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-45-bahamas-mix-jf-grama",
        "name":  "45 - BAHAMAS MIX JF GRAMA",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-30l",
                           "economico-100l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "sacola-38x48",
                           "bobina-30x40",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-46-bahamas-mix-vicosa",
        "name":  "46 - BAHAMAS MIX VICOSA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-50l",
                           "bobina-20x30",
                           "economico-30l",
                           "bobina-25x35",
                           "economico-100l",
                           "bobina-30x40",
                           "sacola-38x48",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-47-bahamas-mix-uberlandia-planalto",
        "name":  "47 - BAHAMAS MIX UBERLANDIA PLANALTO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-48-bahamas-mix-jf-sao-pedro",
        "name":  "48 - BAHAMAS MIX JF SAO PEDRO",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-100l",
                           "bobina-20x30",
                           "economico-50l",
                           "economico-30l",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-38x48",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-49-bahamas-mix-uberaba-cheren",
        "name":  "49 - BAHAMAS MIX UBERABA CHEREN",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-38x48",
                           "sacola-29x39",
                           "bobina-20x30",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-5-supermercado-bahamas-jf-av-brasil",
        "name":  "5 - SUPERMERCADO BAHAMAS JF AV.BRASIL.",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-100l",
                           "economico-50l",
                           "economico-30l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-50-bahamas-mix-patrocinio",
        "name":  "50 - BAHAMAS MIX PATROCINIO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "bobina-20x30",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-52-bahamas-mix-araguari",
        "name":  "52 - BAHAMAS MIX ARAGUARI",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-30x40",
                           "bobina-25x35",
                           "bobina-20x30",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-53-bahamas-mix-uberaba-santana-borges",
        "name":  "53 - BAHAMAS MIX UBERABA SANTANA BORGES",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "bobina-20x30",
                           "bobina-25x35",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-55-bahamas-mix-ituiutaba",
        "name":  "55 - BAHAMAS MIX ITUIUTABA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "bobina-30x40",
                           "bobina-20x30",
                           "sacola-38x48",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-58-bahamas-mix-monte-carmelo",
        "name":  "58 - BAHAMAS MIX MONTE CARMELO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "bobina-20x30",
                           "sacola-29x39",
                           "bobina-30x40",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-57-emporio-bahamas-jf-granbery",
        "name":  "57 - EMPORIO BAHAMAS JF GRANBERY",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-59-supermercado-bahamas-jf-sta-terezinha",
        "name":  "59 - SUPERMERCADO BAHAMAS JF STA TEREZINHA",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-100l",
                           "bobina-20x30",
                           "economico-30l",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-61-bahamas-mix-jf-jk",
        "name":  "61 - BAHAMAS MIX JF JK",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-30l",
                           "economico-100l",
                           "bobina-20x30",
                           "sacola-38x48",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-62-supermercado-bahamas-uberlandia-martins",
        "name":  "62 - SUPERMERCADO BAHAMAS UBERLANDIA MARTINS",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "economico-100l",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-64-bahamas-mix-uberlandia-joao-naves",
        "name":  "64 - BAHAMAS MIX UBERLANDIA JOAO NAVES",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-30x40",
                           "sacola-29x39",
                           "bobina-25x35",
                           "bobina-20x30",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-65-bahamas-mix-araxa",
        "name":  "65 - BAHAMAS MIX ARAXA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-38x48",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-66-bahamas-mix-patos-de-minas",
        "name":  "66 - BAHAMAS MIX PATOS DE MINAS",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "bobina-20x30",
                           "sacola-38x48",
                           "sacola-29x39",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-68-supermercado-bahamas-muriae",
        "name":  "68 - SUPERMERCADO BAHAMAS MURIAE",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-50l",
                           "economico-100l",
                           "economico-30l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-7-bahamas-mix-j-clube",
        "name":  "7 - BAHAMAS MIX J.CLUBE.",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-100l",
                           "economico-30l",
                           "sacola-38x48",
                           "bobina-30x40",
                           "bobina-20x30",
                           "bobina-25x35",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-72-bahamas-mix-frutal",
        "name":  "72 - BAHAMAS MIX FRUTAL",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-30x40",
                           "bobina-25x35",
                           "bobina-20x30",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-74-bahamas-mix-uberlandia-zona-sul",
        "name":  "74 - BAHAMAS MIX UBERLANDIA ZONA SUL",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-30x40",
                           "bobina-25x35",
                           "sacola-38x48",
                           "bobina-20x30",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-75-bahamas-mix-visconde-do-rio-branco",
        "name":  "75 - BAHAMAS MIX VISCONDE DO RIO BRANCO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "economico-100l",
                           "economico-30l",
                           "economico-50l",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-79-bahamas-mix-rio-pomba",
        "name":  "79 - BAHAMAS MIX RIO POMBA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-30l",
                           "bobina-25x35",
                           "economico-50l",
                           "economico-100l",
                           "bobina-20x30",
                           "sacola-29x39",
                           "sacola-38x48",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-8-hiper-bahamas-sao-vicente",
        "name":  "8 - HIPER BAHAMAS SAO VICENTE",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "bobina-20x30",
                           "economico-100l",
                           "economico-30l",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "frequency": 2,
        "lastVisit":  null
    },
    {
        "id":  "bahamas-76-emporio-bahamas-uba",
        "name":  "76 - EMPORIO BAHAMAS UBA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-80-bahamas-mix-iturama",
        "name":  "80 - BAHAMAS MIX ITURAMA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-30x40",
                           "bobina-20x30",
                           "sacola-29x39",
                           "bobina-25x35",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-82-bahamas-mix-araxa-santo-antonio",
        "name":  "82 - BAHAMAS MIX ARAXA SANTO ANTONIO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-93-bahapet-garden-araxa",
        "name":  "93 - BAHAPET & GARDEN ARAXA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bahamas-85-bahamas-mix-edilson-lamartine",
        "name":  "85 - BAHAMAS MIX EDILSON LAMARTINE",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-25x35",
                           "bobina-20x30",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-86-bahamas-mix-jf-retiro",
        "name":  "86 - BAHAMAS MIX JF RETIRO",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "bobina-25x35",
                           "bobina-20x30",
                           "economico-50l",
                           "economico-100l",
                           "economico-30l",
                           "sacola-38x48",
                           "bobina-30x40",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-87-bahamas-mix-ponte-nova",
        "name":  "87 - BAHAMAS MIX PONTE NOVA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-50l",
                           "economico-30l",
                           "bobina-25x35",
                           "bobina-20x30",
                           "economico-100l",
                           "bobina-30x40",
                           "sacola-38x48",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-9-hiper-bahamas-manoel-honorio",
        "name":  "9 - HIPER BAHAMAS MANOEL HONORIO",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-50l",
                           "economico-100l",
                           "economico-30l",
                           "bobina-20x30",
                           "sacola-29x39",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "frequency": 2,
        "lastVisit":  null
    },
    {
        "id":  "bahamas-90-bahamas-mix-sao-joao-nepomuceno",
        "name":  "90 - BAHAMAS MIX SAO JOAO NEPOMUCENO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "economico-100l",
                           "economico-30l",
                           "bobina-25x35",
                           "bobina-30x40",
                           "bobina-20x30",
                           "economico-50l",
                           "sacola-38x48",
                           "sacola-29x39",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-94-bahapet-garden-sao-joao-nepomuceno",
        "name":  "94 - BAHAPET & GARDEN SAO JOAO NEPOMUCENO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bahamas-91-bahamas-mix-ituiutaba-ii",
        "name":  "91 - BAHAMAS MIX - ITUIUTABA II",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-30x40",
                           "bobina-20x30",
                           "bobina-25x35",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-92-supermercado-bahamas-jf-linhares",
        "name":  "92 - SUPERMERCADO BAHAMAS JF LINHARES",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "economico-100l",
                           "economico-50l",
                           "economico-30l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-24-emporio-bahamas-jf-cascatinha",
        "name":  "24 - EMPORIO BAHAMAS JF CASCATINHA",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "frequency": 1,
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-6-emporio-bahamas-jf-sao-mateus",
        "name":  "6 - EMPORIO BAHAMAS JF SAO MATEUS",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "frequency": 1,
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-54-bahamas-express-jf-rio-branco",
        "name":  "54 - BAHAMAS EXPRESS JF RIO BRANCO",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "frequency": 1,
        "lastVisit":  null
    },
    {
        "id":  "bahamas-jf-29-emporio-bahamas-santo-antonio",
        "name":  "29 - EMPORIO BAHAMAS SANTO ANTONIO",
        "network":  "BAHAMAS JF",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "frequency": 1,
        "lastVisit":  null
    },
    {
        "id":  "bahamas-95-bahamas-mix-ube-segismundo",
        "name":  "95 - BAHAMAS MIX UBE SEGISMUNDO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "bobina-30x40",
                           "bobina-20x30",
                           "bobina-25x35",
                           "sacola-29x39",
                           "sacola-38x48",
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-96-bahapet-garden-uberlandia-segismundo",
        "name":  "96 - BAHAPET & GARDEN - UBERLANDIA SEGISMUNDO",
        "network":  "BAHAMAS",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "barcelos-atacadista-barcelos-atacadista-guarus-plaza",
        "name":  "BARCELOS ATACADISTA - GUARUS PLAZA",
        "network":  "BARCELOS ATACADISTA",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "barcelos-atacadista-barcelos-atacadista-itaborai",
        "name":  "BARCELOS ATACADISTA - ITABORAI",
        "network":  "BARCELOS ATACADISTA",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "barcelos-atacadista-barcelos-atacadista-sao-goncalo",
        "name":  "BARCELOS ATACADISTA - SAO GONCALO",
        "network":  "BARCELOS ATACADISTA",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-13-de-maio",
        "name":  "SUPER BOM - 13 DE MAIO",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-campo-grande",
        "name":  "SUPER BOM - CAMPO GRANDE",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-colubande",
        "name":  "SUPER BOM - COLUBANDE",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-curicica",
        "name":  "SUPER BOM - CURICICA",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-goytacazes",
        "name":  "SUPER BOM - GOYTACAZES",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-guarus-plaza",
        "name":  "SUPER BOM - GUARUS PLAZA",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-ips",
        "name":  "SUPER BOM - IPS",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-nova-iguacu",
        "name":  "SUPER BOM - NOVA IGUACU",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-partage-shopping",
        "name":  "SUPER BOM - PARTAGE SHOPPING",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-sao-pedro-da-aldeia",
        "name":  "SUPER BOM - SAO PEDRO DA ALDEIA",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-28-de-marco",
        "name":  "SUPER BOM - 28 DE MARCO",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-tarcisio-miranda",
        "name":  "SUPER BOM - TARCISIO MIRANDA",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-campista",
        "name":  "SUPER BOM - CAMPISTA",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-bartolomeu",
        "name":  "SUPER BOM - BARTOLOMEU",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-alberto-torres",
        "name":  "SUPER BOM - ALBERTO TORRES",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-visconde-jose-alves-de-azevedo",
        "name":  "SUPER BOM - VISCONDE JOSE ALVES DE AZEVEDO",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-uebe-turf",
        "name":  "SUPER BOM - UEBE TURF",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-alberto-lamego",
        "name":  "SUPER BOM - ALBERTO LAMEGO",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "super-bom-super-bom-sao-joao-da-barra",
        "name":  "SUPER BOM - SAO JOAO DA BARRA",
        "network":  "SUPER BOM",
        "frequency": 1,
        "productIds":  [
                           "economico-15l",
                           "economico-30l",
                           "economico-50l",
                           "economico-100l",
                           "reforcado-100l",
                           "reforcado-200l"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-mg-atacadao-mg-uberlandia",
        "name":  "ATACADAO MG - UBERLANDIA",
        "network":  "ATACADAO MG",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-mg-atacadao-mg-juiz-de-fora",
        "name":  "ATACADAO MG - JUIZ DE FORA",
        "network":  "ATACADAO MG",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-mg-atacadao-mg-contagem",
        "name":  "ATACADAO MG - CONTAGEM",
        "network":  "ATACADAO MG",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-mg-atacadao-mg-uberaba",
        "name":  "ATACADAO MG - UBERABA",
        "network":  "ATACADAO MG",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-mg-atacadao-mg-sete-lagoas",
        "name":  "ATACADAO MG - SETE LAGOAS",
        "network":  "ATACADAO MG",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-mg-atacadao-mg-patos-de-minas",
        "name":  "ATACADAO MG - PATOS DE MINAS",
        "network":  "ATACADAO MG",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-mg-atacadao-mg-betim",
        "name":  "ATACADAO MG - BETIM",
        "network":  "ATACADAO MG",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-mg-atacadao-mg-governador-valadares",
        "name":  "ATACADAO MG - GOVERNADOR VALADARES",
        "network":  "ATACADAO MG",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-mg-atacadao-mg-pampulha",
        "name":  "ATACADAO MG - PAMPULHA",
        "network":  "ATACADAO MG",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-mg-atacadao-mg-contagem-shopping",
        "name":  "ATACADAO MG - CONTAGEM SHOPPING",
        "network":  "ATACADAO MG",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-areal",
        "name":  "804 BRAMIL - AREAL",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-barra-do-pirai",
        "name":  "806 BRAMIL - BARRA DO PIRAI",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-paraiba-do-sul-i",
        "name":  "813 BRAMIL - PARAIBA DO SUL AVENIDA",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-paraiba-do-sul-ii",
        "name":  "805 BRAMIL - PARAIBA DO SUL BARAO",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-paraiba-do-sul-iii",
        "name":  "815 BRAMIL - PARAIBA DO SUL PRACA",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-tres-rios-i",
        "name":  "821 BRAMIL - TRES RIOS CONDESSA",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-tres-rios-ii",
        "name":  "820 BRAMIL - TRES RIOS AUTONOMIA",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-tres-rios-iii",
        "name":  "822 BRAMIL - TRES RIOS VILA ISABEL",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-posse",
        "name":  "818 BRAMIL - POSSE",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-miguel-pereira",
        "name":  "811 BRAMIL - MIGUEL PEREIRA",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bramil-bramil-vassouras",
        "name":  "824 BRAMIL - VASSOURAS",
        "network":  "BRAMIL",
        "frequency": 1,
        "productIds":  [
                           "bramil-lixo-15l",
                           "bramil-lixo-30l",
                           "bramil-lixo-50l",
                           "bramil-lixo-100l",
                           "bramil-reforcado-100l",
                           "bramil-reforcado-50l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-924-atacadao-alagoinhas",
        "name":  "924 ATACADAO - ALAGOINHAS",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-68-atacadao-aracaju-br",
        "name":  "68 ATACADAO - ARACAJU BR",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-862-atacadao-aracaju-goni-alo-prado",
        "name":  "862 ATACADAO - ARACAJU GONCALO PRADO",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-274-atacadao-aracaju-tancredo-neves",
        "name":  "274 ATACADAO - ARACAJU TANCREDO NEVES",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-926-atacadao-barreiras",
        "name":  "926 ATACADAO - BARREIRAS",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-845-atacadao-camai-ari-centro",
        "name":  "845 ATACADAO - CAMACARI CENTRO",
        "network":  "ATACADAO BA",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-915-atacadao-camai-ari-via-parafuso",
        "name":  "915 ATACADAO - CAMACARI VIA PARAFUSO",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-911-atacadao-eunapolis",
        "name":  "911 ATACADAO - EUNAPOLIS",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-914-atacadao-feira-morada-das-arvores",
        "name":  "914 ATACADAO - FEIRA MORADA DAS ARVORES",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-830-atacadao-feira-pedra-descanso",
        "name":  "830 ATACADAO - FEIRA PEDRA DESCANSO",
        "network":  "ATACADAO BA",
        "frequency": 1,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-908-atacadao-feira-subae",
        "name":  "908 ATACADAO - FEIRA SUBAE",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-906-atacadao-ilheus-br",
        "name":  "906 ATACADAO - ILHEUS BR",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-932-atacadao-ilheus-praia",
        "name":  "932 ATACADAO - ILHEUS PRAIA",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-913-atacadao-irece",
        "name":  "913 ATACADAO - IRECE",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-741-atacadao-itaparica",
        "name":  "741 ATACADAO - ITAPARICA",
        "network":  "ATACADAO BA",
        "frequency": 1,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-887-atacadao-juazeiro",
        "name":  "887 ATACADAO - JUAZEIRO",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-824-atacadao-lauro-de-freitas-caji",
        "name":  "824 ATACADAO - LAURO DE FREITAS CAJI",
        "network":  "ATACADAO BA",
        "frequency": 1,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-907-atacadao-lauro-de-freitas-portao",
        "name":  "907 ATACADAO - LAURO DE FREITAS PORTAO",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-902-atacadao-santo-antonio-de-jesus",
        "name":  "902 ATACADAO - SANTO ANTONIO DE JESUS",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-909-atacadao-simoes-filho",
        "name":  "909 ATACADAO - SIMOES FILHO",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-916-atacadao-ssa-acm",
        "name":  "916 ATACADAO - SSA ACM",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-695-atacadao-ssa-barra",
        "name":  "695 ATACADAO - SSA BARRA",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-918-atacadao-ssa-bonoco",
        "name":  "918 ATACADAO - SSA BONOCO",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-835-atacadao-ssa-cabula",
        "name":  "835 ATACADAO - SSA CABULA",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-917-atacadao-ssa-cajazeiras",
        "name":  "917 ATACADAO - SSA CAJAZEIRAS",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-942-atacadao-ssa-campinas-brotas",
        "name":  "942 ATACADAO - SSA CAMPINAS BROTAS",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-618-atacadao-ssa-garibaldi",
        "name":  "618 ATACADAO - SSA GARIBALDI",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-920-atacadao-ssa-iguatemi",
        "name":  "920 ATACADAO - SSA IGUATEMI",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-742-atacadao-ssa-itapua",
        "name":  "742 ATACADAO - SSA ITAPUA",
        "network":  "ATACADAO BA",
        "frequency": 1,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-851-atacadao-ssa-mares",
        "name":  "851 ATACADAO - EGUAS",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-324-atacadao-br",
        "name":  "324 ATACADAO - BR",
        "network":  "ATACADAO BA",
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-921-atacadao-ssa-mata-escura",
        "name":  "921 ATACADAO - SSA MATA ESCURA",
        "network":  "ATACADAO BA",
        "frequency": 1,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-841-atacadao-ssa-pau-da-lima",
        "name":  "841 ATACADAO - SSA PAU DA LIMA",
        "network":  "ATACADAO BA",
        "frequency": 1,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-696-atacadao-ssa-pituba",
        "name":  "696 ATACADAO - SSA PITUBA",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-923-atacadao-ssa-trobogy",
        "name":  "923 ATACADAO - SSA TROBOGY",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l",
                           "sacola-verde-38x50",
                           "sacola-verde-40x50"
                       ],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-910-atacadao-texeira-de-freitas",
        "name":  "910 ATACADAO - TEXEIRA DE FREITAS",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-896-atacadao-valenca",
        "name":  "896 ATACADAO - VALENCA",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-894-atacadao-vitoria-conquista-av-pres-dutra-br",
        "name":  "894 ATACADAO - VITORIA CONQUISTA AV PRES DUTRA - BR",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "atacadao-ba-820-atacadao-vitoria-da-conquista-brumado",
        "name":  "820 ATACADAO - VITORIA DA CONQUISTA BRUMADO",
        "network":  "ATACADAO BA",
        "frequency": 2,
        "productIds":  [
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "sacola-29x39",
                           "sacola-38x48",
                           "hiperroll-15l",
                           "hiperroll-30l",
                           "hiperroll-50l",
                           "hiperroll-100l",
                           "reforcado-100l",
                           "reforcado-200l"],
        "status":  "pending",
        "lastVisit":  null
    },
    {
        "id":  "bahamas-69-emporio-bahamas-uberlandia-center-shopping",
        "name":  "69 - EMPORIO BAHAMAS UBERLANDIA CENTER SHOPPING",
        "network":  "BAHAMAS",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40",
                           "pending"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-97-emporio-bahamas-jardim-karaiba",
        "name":  "97 - EMPORIO BAHAMAS JARDIM KARAIBA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l",
                           "bobina-20x30",
                           "bobina-25x35",
                           "bobina-30x40"
                       ],
        "lastVisit":  null
    },
    {
        "id":  "bahamas-98-emporio-bahamas-marileusa",
        "name":  "98 - EMPORIO BAHAMAS MARILEUSA",
        "network":  "BAHAMAS",
        "productIds":  [
                           "lixo-bahamas-30l",
                           "lixo-bahamas-50l",
                           "lixo-bahamas-100l"
                       ],
        "lastVisit":  null
    },{
        "id": "bramil-nova-friburgo",
        "name": "812 BRAMIL - NOVA FRIBURGO",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-pinheiral-i",
        "name": "816 BRAMIL - PINHEIRAL ORIENTE",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-pinheiral-ii",
        "name": "817 BRAMIL - PINHEIRAL SAO JORGE",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-levy-gasparian",
        "name": "807 BRAMIL - COMENDADOR LEVY GASPARIAN",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-paty-dos-alferes-i",
        "name": "803 BRAMIL - ARCOZELO",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-paty-dos-alferes-ii",
        "name": "814 BRAMIL - PATY DO ALFERES",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-valenca",
        "name": "823 BRAMIL - VALENCA",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-matias-barbosa",
        "name": "810 BRAMIL - MATIAS BARBOSA",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-petropolis-i",
        "name": "808 BRAMIL - ITAIPAVA",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-petropolis-ii",
        "name": "809 BRAMIL - ITAMARATI",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-petropolis-iii",
        "name": "819 BRAMIL - QUITANDINHA",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    },{
        "id": "bramil-volta-redonda",
        "name": "825 BRAMIL - VOLTA REDONDA",
        "network": "BRAMIL",
        "frequency": 1,
        "productIds": ["bramil-lixo-15l", "bramil-lixo-30l", "bramil-lixo-50l", "bramil-lixo-100l", "bramil-reforcado-100l", "bramil-reforcado-50l"],
        "status": "pending",
        "lastVisit": null
    }];

