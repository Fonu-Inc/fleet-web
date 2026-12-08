import type { NigerianState } from "@truckmoov/api/auth";

/**
 * Cities and their local government areas per state, copied from the design app.
 *
 * shortcut: the design's city list; KYC stores `city` as free text and checks `lga` and
 * `serviceAreas` against its own LGA list, so every LGA here is spelled the API's way. Replace
 * with an API city → LGA list if the backend ever serves one.
 */
const LGAS_BY_CITY: Record<NigerianState, Record<string, string[]>> = {
  "Abia": {
    Aba: [
      "Aba North",
      "Aba South",
      "Osisioma",
      "Obingwa",
      "Ugwunagbo",
    ],
    Umuahia: [
      "Umuahia North",
      "Umuahia South",
      "Ikwuano",
    ],
    Arochukwu: ["Arochukwu"],
    Ohafia: ["Ohafia"],
    Bende: ["Bende"],
  },
  "Adamawa": {
    Yola: [
      "Yola North",
      "Yola South",
    ],
    Jimeta: [
      "Yola North",
      "Girei",
    ],
    Mubi: [
      "Mubi North",
      "Mubi South",
    ],
    Numan: ["Numan"],
    Ganye: ["Ganye"],
  },
  "Akwa Ibom": {
    "Uyo": [
      "Uyo",
      "Uruan",
      "Itu",
      "Ibesikpo Asutan",
    ],
    "Eket": [
      "Eket",
      "Esit Eket",
    ],
    "Ikot Ekpene": [
      "Ikot Ekpene",
      "Essien Udim",
    ],
    "Oron": [
      "Oron",
      "Mbo",
    ],
    "Abak": ["Abak"],
  },
  "Anambra": {
    Awka: [
      "Awka North",
      "Awka South",
    ],
    Onitsha: [
      "Onitsha North",
      "Onitsha South",
      "Ogbaru",
    ],
    Nnewi: [
      "Nnewi North",
      "Nnewi South",
    ],
    Ekwulobia: ["Aguata"],
    Obosi: ["Idemili North"],
    Ihiala: ["Ihiala"],
  },
  "Bauchi": {
    "Bauchi": ["Bauchi"],
    "Azare": ["Katagum"],
    "Misau": ["Misau"],
    "Jama’are": ["Jama’are"],
    "Ningi": ["Ningi"],
  },
  "Bayelsa": {
    Yenagoa: ["Yenagoa"],
    Brass: ["Brass"],
    Ogbia: ["Ogbia"],
    Nembe: ["Nembe"],
    Kaiama: ["Kolokuma/Opokuma"],
    Sagbama: ["Sagba/Sagbama"],
  },
  "Benue": {
    "Makurdi": [
      "Makurdi",
      "Guma",
    ],
    "Gboko": ["Gboko"],
    "Otukpo": ["Oturkpo"],
    "Katsina-Ala": ["Katsina-Ala"],
    "Vandeikya": ["Vandeikya"],
  },
  "Borno": {
    Maiduguri: [
      "Maiduguri",
      "Jere",
    ],
    Biu: ["Biu"],
    Bama: ["Bama"],
    Dikwa: ["Dikwa"],
    Monguno: ["Monguno"],
  },
  "Cross River": {
    Calabar: [
      "Calabar Municipal",
      "Calabar South",
      "Akpabuyo",
      "Odukpani",
    ],
    Ikom: ["Ikom"],
    Ogoja: ["Ogoja"],
    Obudu: ["Obudu"],
    Ugep: ["Yakuur"],
  },
  "Delta": {
    Asaba: [
      "Oshimili South",
      "Oshimili North",
    ],
    Warri: [
      "Warri South",
      "Warri North",
      "Uvwie",
      "Udu",
    ],
    Sapele: ["Sapele"],
    Ughelli: [
      "Ughelli North",
      "Ughelli South",
    ],
    Agbor: [
      "Ika South",
      "Ika North East",
    ],
    Abraka: ["Ethiope East"],
    Oleh: ["Isoko South"],
  },
  "Ebonyi": {
    Abakaliki: [
      "Abakaliki",
      "Ebonyi",
      "Izzi",
    ],
    Afikpo: [
      "Afikpo North",
      "Afikpo South",
    ],
    Onueke: ["Ezza South"],
    Ezzamgbo: ["Ohaukwu"],
    Uburu: ["Ohaozara"],
  },
  "Edo": {
    "Benin City": [
      "Oredo",
      "Egor",
      "Ikpoba-Okha",
      "Ovia North-East",
      "Uhunmwonde",
    ],
    "Auchi": ["Etsako West"],
    "Ekpoma": ["Esan West"],
    "Uromi": ["Esan North-East"],
    "Ubiaja": ["Esan South-East"],
  },
  "Ekiti": {
    "Ado-Ekiti": [
      "Ado-Ekiti",
      "Irepodun/Ifelodun",
    ],
    "Ikere-Ekiti": ["Ikere"],
    "Ikole-Ekiti": ["Ikole"],
    "Ijero-Ekiti": ["Ijero"],
    "Oye-Ekiti": ["Oye"],
  },
  "Enugu": {
    "Enugu": [
      "Enugu North",
      "Enugu South",
      "Enugu East",
    ],
    "Nsukka": ["Nsukka"],
    "Oji River": ["Oji River"],
    "Agbani": ["Nkanu West"],
    "Udi": ["Udi"],
  },
  "FCT": {
    Abuja: ["Abuja Municipal Area Council"],
    Gwagwalada: ["Gwagwalada"],
    Kuje: ["Kuje"],
    Kwali: ["Kwali"],
    Abaji: ["Abaji"],
    Bwari: ["Bwari"],
  },
  "Gombe": {
    Gombe: ["Gombe"],
    Kumo: ["Akko"],
    Billiri: ["Billiri"],
    Bajoga: ["Funakaye"],
    Dukku: ["Dukku"],
  },
  "Imo": {
    Owerri: [
      "Owerri Municipal",
      "Owerri North",
      "Owerri West",
    ],
    Orlu: ["Orlu"],
    Okigwe: ["Okigwe"],
    Oguta: ["Oguta"],
    Mgbidi: ["Oru West"],
  },
  "Jigawa": {
    "Dutse": ["Dutse"],
    "Hadejia": ["Hadejia"],
    "Gumel": ["Gumel"],
    "Kazaure": ["Kazaure"],
    "Ringim": ["Ringim"],
    "Birnin Kudu": ["Birnin Kudu"],
  },
  "Kaduna": {
    "Kaduna": [
      "Kaduna North",
      "Kaduna South",
      "Chikun",
      "Igabi",
    ],
    "Zaria": [
      "Zaria",
      "Sabon Gari",
    ],
    "Kafanchan": ["Jema’a"],
    "Kagoro": ["Kaura"],
    "Birnin Gwari": ["Birnin Gwari"],
  },
  "Kano": {
    Kano: [
      "Kano Municipal",
      "Fagge",
      "Dala",
      "Gwale",
      "Tarauni",
      "Nasarawa",
      "Ungogo",
      "Kumbotso",
    ],
    Wudil: ["Wudil"],
    Gwarzo: ["Gwarzo"],
    Bichi: ["Bichi"],
    Rano: ["Rano"],
  },
  "Katsina": {
    "Katsina": ["Katsina"],
    "Daura": ["Daura"],
    "Funtua": ["Funtua"],
    "Dutsin-Ma": ["Dutsin-Ma"],
    "Malumfashi": ["Malumfashi"],
  },
  "Kebbi": {
    "Birnin Kebbi": ["Birnin Kebbi"],
    "Argungu": ["Argungu"],
    "Yauri": ["Yauri"],
    "Zuru": ["Zuru"],
    "Jega": ["Jega"],
  },
  "Kogi": {
    Lokoja: ["Lokoja"],
    Okene: ["Okene"],
    Idah: ["Idah"],
    Kabba: ["Kabba/Bunu"],
    Ankpa: ["Ankpa"],
    Ajaokuta: ["Ajaokuta"],
  },
  "Kwara": {
    "Ilorin": [
      "Ilorin West",
      "Ilorin East",
      "Ilorin South",
    ],
    "Offa": ["Offa"],
    "Omu-Aran": ["Irepodun"],
    "Lafiagi": ["Edu"],
    "Jebba": ["Moro"],
    "Patigi": ["Pategi"],
  },
  "Lagos": {
    Lagos: [
      "Lagos Island",
      "Lagos Mainland",
      "Surulere",
      "Mushin",
      "Shomolu",
      "Kosofe",
      "Oshodi-Isolo",
      "Ajeromi-Ifelodun",
      "Amuwo-Odofin",
      "Alimosho",
      "Agege",
      "Ifako-Ijaiye",
      "Ojo",
    ],
    Ikeja: ["Ikeja"],
    Ikorodu: ["Ikorodu"],
    Epe: ["Epe"],
    Badagry: ["Badagry"],
    Apapa: ["Apapa"],
    Lekki: [
      "Eti-Osa",
      "Ibeju-Lekki",
    ],
  },
  "Nasarawa": {
    Lafia: ["Lafia"],
    Keffi: ["Keffi"],
    Akwanga: ["Akwanga"],
    Nasarawa: ["Nasarawa"],
    Karu: ["Karu"],
    Doma: ["Doma"],
  },
  "Niger": {
    "Minna": [
      "Chanchaga",
      "Bosso",
    ],
    "Bida": ["Bida"],
    "Suleja": [
      "Suleja",
      "Tafa",
    ],
    "Kontagora": ["Kontagora"],
    "New Bussa": ["Borgu"],
    "Lapai": ["Lapai"],
  },
  "Ogun": {
    "Abeokuta": [
      "Abeokuta North",
      "Abeokuta South",
      "Odeda",
      "Obafemi/Obafemi Owode",
    ],
    "Ijebu Ode": ["Ijebu Ode"],
    "Sagamu": ["Shaga/Shagamu"],
    "Ota": ["Ado-Odo/Ota"],
    "Ilaro": ["Yewa South"],
    "Ifo": ["Ifo"],
  },
  "Ondo": {
    Akure: [
      "Akure South",
      "Akure North",
    ],
    Ondo: [
      "Ondo West",
      "Ondo East",
    ],
    Owo: ["Owo"],
    Ikare: ["Akoko North-East"],
    Okitipupa: ["Okitipupa"],
    Ore: ["Odigbo"],
  },
  "Osun": {
    "Osogbo": [
      "Osogbo",
      "Olorunda",
    ],
    "Ile-Ife": [
      "Ife Central",
      "Ife East",
      "Ife North",
      "Ife South",
    ],
    "Ilesa": [
      "Ilesa East",
      "Ilesa West",
    ],
    "Ede": [
      "Ede North",
      "Ede South",
    ],
    "Iwo": ["Iwo"],
    "Ikirun": ["Ifelodun"],
  },
  "Oyo": {
    Ibadan: [
      "Ibadan North",
      "Ibadan North-East",
      "Ibadan North-West",
      "Ibadan South-East",
      "Ibadan South-West",
      "Akinyele",
      "Egbeda",
      "Lagelu",
      "Oluyole",
      "Ona Ara",
      "Ido",
    ],
    Ogbomosho: [
      "Ogbomosho North",
      "Ogbomosho South",
    ],
    Oyo: [
      "Oyo East",
      "Oyo West",
      "Atiba",
    ],
    Iseyin: ["Iseyin"],
    Saki: [
      "Saki West",
      "Saki East",
    ],
    Eruwa: ["Ibarapa East"],
  },
  "Plateau": {
    Jos: [
      "Jos North",
      "Jos South",
      "Jos East",
    ],
    Bukuru: ["Jos South"],
    Pankshin: ["Pankshin"],
    Shendam: ["Shendam"],
    Langtang: ["Langtang North"],
  },
  "Rivers": {
    "Port Harcourt": [
      "Port Harcourt",
      "Obio/Akpor",
      "Eleme",
      "Ikwerre",
      "Oyigbo",
    ],
    "Bonny": ["Bonny"],
    "Bori": ["Khana"],
    "Ahoada": [
      "Ahoada East",
      "Ahoada West",
    ],
    "Omoku": ["Ogba/Egbema/Ndoni"],
    "Okrika": ["Okrika"],
  },
  "Sokoto": {
    Sokoto: [
      "Sokoto North",
      "Sokoto South",
      "Wamako",
    ],
    Tambuwal: ["Tambuwal"],
    Gwadabawa: ["Gwadabawa"],
    Wurno: ["Wurno"],
    Illela: ["Illela"],
  },
  "Taraba": {
    Jalingo: ["Jalingo"],
    Wukari: ["Wukari"],
    Bali: ["Bali"],
    Takum: ["Takum"],
    Gembu: ["Sardauna"],
  },
  "Yobe": {
    Damaturu: ["Damaturu"],
    Potiskum: ["Potiskum"],
    Gashua: ["Bade"],
    Nguru: ["Nguru"],
    Geidam: ["Geidam"],
  },
  "Zamfara": {
    "Gusau": ["Gusau"],
    "Kaura Namoda": ["Kaura Namoda"],
    "Talata Mafara": ["Talata Mafara"],
    "Anka": ["Anka"],
    "Gummi": ["Gummi"],
  },
};

/** The cities offered for a state, or none before a state is picked. */
export function citiesOf(state: string): string[] {
  return Object.keys(LGAS_BY_CITY[state as NigerianState] ?? {});
}

/** The local government areas of a city, also the service areas it offers. */
export function lgasOf(state: string, city: string): string[] {
  return LGAS_BY_CITY[state as NigerianState]?.[city] ?? [];
}
