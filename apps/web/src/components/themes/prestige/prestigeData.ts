// Auto-extracted Stage-1 1:1 Prestige (Allure) dataset from live prestige-theme-allure.myshopify.com
// Stage 1 uses original English copy + local /shopify-ref/prestige/* media for exact desktop & mobile pixel matching.
// Stage 2 swaps in regenerated color/vibe-matched images + Russian copy.

export interface PrestigeSwatch {
  label: string;
  image: string;
  color: string;
}

export interface PrestigeProductItem {
  handle: string;
  title: string;
  badge: string;
  price: string;
  primaryImage: string;
  secondaryImage: string;
  swatches: readonly PrestigeSwatch[];
}

export const PRESTIGE_STAGE1_DATA = {
  "header": {
    "countdownText": "super Sale Up to 40% off",
    "countdownLinkLabel": "shop now",
    "logoDark": "/shopify-ref/prestige/logo_c6835f.png",
    "logoWhite": "/shopify-ref/prestige/logo-white_8db74cb7-8ecf-4597-b9e4-56e9ca746b6d_9eeddf.png",
    "navItems": [
      "Women",
      "Men",
      "Blog",
      "About",
      "Presets"
    ]
  },
  "slides": [
    {
      "id": "slide-1",
      "mediaType": "video",
      "desktopVideo": "/shopify-ref/prestige/a9ea64c362124ba0b6ffc37ea30bc5c8.HD-1080p-4.8Mbp_d9ccfd.mp4",
      "desktopPoster": "/shopify-ref/prestige/a9ea64c362124ba0b6ffc37ea30bc5c8.thumbnail.00000_093c6f.jpg",
      "mobileVideo": "/shopify-ref/prestige/da1173adbe5d4b43b20b85045ab57b9a.HD-1080p-2.5Mbp_ba1cc7.mp4",
      "mobilePoster": "/shopify-ref/prestige/da1173adbe5d4b43b20b85045ab57b9a.thumbnail.00000_2b9eb7.jpg",
      "desktopImage": "/shopify-ref/prestige/a9ea64c362124ba0b6ffc37ea30bc5c8.thumbnail.00000_093c6f.jpg",
      "mobileImage": "/shopify-ref/prestige/a9ea64c362124ba0b6ffc37ea30bc5c8.thumbnail.00000_093c6f.jpg",
      "subheading": "New collection",
      "heading": "Beauties",
      "buttons": [
        {
          "label": "Women",
          "dark": false,
          "outline": false
        },
        {
          "label": "Men",
          "dark": true,
          "outline": false
        }
      ],
      "align": "center",
      "gradient": "linear-gradient(0deg, rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0) 50%)"
    },
    {
      "id": "slide-2",
      "mediaType": "image",
      "desktopVideo": "",
      "desktopPoster": "/shopify-ref/prestige/Slideshow_-_Desktop_-_home_909421.jpg",
      "mobileVideo": "",
      "mobilePoster": "/shopify-ref/prestige/Slideshow_-_Mobile_-_home_58a35f.jpg",
      "desktopImage": "/shopify-ref/prestige/Slideshow_-_Desktop_-_home_909421.jpg",
      "mobileImage": "/shopify-ref/prestige/Slideshow_-_Mobile_-_home_58a35f.jpg",
      "subheading": "Le Sac Baguette",
      "heading": "Inspired by the 90s",
      "buttons": [
        {
          "label": "Shop now",
          "dark": false,
          "outline": false
        }
      ],
      "align": "center",
      "gradient": "linear-gradient(0deg, rgba(0, 0, 0, 0.2), rgba(0, 0, 0, 0) 100%)"
    },
    {
      "id": "slide-3",
      "mediaType": "image",
      "desktopVideo": "",
      "desktopPoster": "/shopify-ref/prestige/NOVA-LZDVERT2_e69100.jpg",
      "mobileVideo": "",
      "mobilePoster": "/shopify-ref/prestige/NOVA-LZDVERT2_mobile_2cba5c.jpg",
      "desktopImage": "/shopify-ref/prestige/NOVA-LZDVERT2_e69100.jpg",
      "mobileImage": "/shopify-ref/prestige/NOVA-LZDVERT2_mobile_2cba5c.jpg",
      "subheading": "Le Nova",
      "heading": "Elegant & Timeless",
      "buttons": [
        {
          "label": "View collection",
          "dark": false,
          "outline": false
        }
      ],
      "align": "center",
      "gradient": "linear-gradient(180deg, rgba(54, 54, 54, 0.1), rgba(4, 4, 4, 0.45) 100%)"
    }
  ],
  "featuredCollections1": {
    "subheading": "Our best sellers",
    "heading": "",
    "tabs": [
      {
        "label": "Women",
        "products": [
          {
            "handle": "le-mini-dalia-black-liege",
            "title": "Le Mini Dalia Black Liégé",
            "badge": "",
            "price": "$350.00",
            "primaryImage": "/shopify-ref/prestige/Le-Mini-Dalia-Lisse-Noir-01_9e317e.webp",
            "secondaryImage": "/shopify-ref/prestige/Le-Mini-Dalia-Lisse-Noir-04_d5274d.webp",
            "swatches": []
          },
          {
            "handle": "le-gina-petrol-liege",
            "title": "Le Gina Petrol Liégé",
            "badge": "New",
            "price": "$380.00",
            "primaryImage": "/shopify-ref/prestige/Le-Gina-Liege-Petrole-01_6b1ce683-98ce-4739-9915_f56b33.jpg",
            "secondaryImage": "/shopify-ref/prestige/Le-Gina-Liege-Petrole-04_6fc019d3-38a9-4a96-be87_3e3968.jpg",
            "swatches": []
          },
          {
            "handle": "le-sac-elegant-brown-patent-leather",
            "title": "Le sac Elegant \nBrown Patent Leather",
            "badge": "New",
            "price": "$380.00",
            "primaryImage": "/shopify-ref/prestige/Elegant-Cuir-Miroir-Chocolat-01_78e03cea-f382-4f_7c6dab.jpg",
            "secondaryImage": "/shopify-ref/prestige/Elegant-Cuir-Miroir-Chocolat-02_cc09ca74-457f-42_efa059.jpg",
            "swatches": []
          },
          {
            "handle": "le-grand-nova-ivory-liege",
            "title": "Le Grand Nova Ivory Liégé",
            "badge": "Best seller",
            "price": "$450.00",
            "primaryImage": "/shopify-ref/prestige/Grand-Nova-Lisse-Ivoire-01_c5e43010-e4a3-4dac-97_175dfd.jpg",
            "secondaryImage": "/shopify-ref/prestige/Grand-Nova-Lisse-Ivoire-02_348ac141-50cb-4494-98_974588.jpg",
            "swatches": []
          },
          {
            "handle": "le-dalia-ivory-liege",
            "title": "Le Dalia Ivory Liégé",
            "badge": "Best seller",
            "price": "$380.00",
            "primaryImage": "/shopify-ref/prestige/le-tuilli-ivoire1_de480f07-0e23-4872-839f-0503d7_3d261c.jpg",
            "secondaryImage": "/shopify-ref/prestige/le-tuilli-ivoire2_0f5ef676-1ffa-4bb6-842f-4d7eaa_2303cd.jpg",
            "swatches": []
          }
        ],
        "cta": "All women's bags"
      },
      {
        "label": "Men",
        "products": [
          {
            "handle": "le-slim-briefcase-black-pebbled-leather",
            "title": "Le Slim Briefcase Black Pebbled Leather",
            "badge": "New",
            "price": "$420.00",
            "primaryImage": "/shopify-ref/prestige/Weekender-Petit-Graine-Noir-01_2d183d7c-8a43-43b_c28e95.jpg",
            "secondaryImage": "/shopify-ref/prestige/Weekender-Petit-Graine-Noir-03_13d4489b-d9e4-4f7_971fc6.jpg",
            "swatches": []
          },
          {
            "handle": "le-portfolio-navy",
            "title": "Le Portfolio Navy",
            "badge": "",
            "price": "$320.00",
            "primaryImage": "/shopify-ref/prestige/Cartable-Cuir-Graine-Bleu-01_2741b91d-7bc9-411b-_7bb930.jpg",
            "secondaryImage": "/shopify-ref/prestige/Cartable-Cuir-Graine-Bleu-02-2_d7f8dbf3-eece-498_0b9392.jpg",
            "swatches": []
          },
          {
            "handle": "le-nouveau-cartable-buffalo-khaki",
            "title": "Le Nouveau Cartable Buffalo Khaki",
            "badge": "",
            "price": "$420.00",
            "primaryImage": "/shopify-ref/prestige/Le-Nouveau-Cartable-Buffle-Kaki-01_101ea695-e525_3dc95f.jpg",
            "secondaryImage": "/shopify-ref/prestige/Le-Nouveau-Cartable-Buffle-Kaki-02_da5457cf-ab7f_c6aa5f.jpg",
            "swatches": []
          },
          {
            "handle": "le-compact-weekender-black-pebbled-leather",
            "title": "Le Compact Weekender Black Pebbled Leather",
            "badge": "Best seller",
            "price": "$470.00",
            "primaryImage": "/shopify-ref/prestige/Weekender-Graine-Noir-01_30f52b96-4635-4e78-a3aa_22d413.jpg",
            "secondaryImage": "/shopify-ref/prestige/Weekender-Graine-Noir-03_c4c1cb18-c139-4fab-b283_89af18.jpg",
            "swatches": []
          },
          {
            "handle": "le-nouveau-backpack-black",
            "title": "Le Nouveau Backpack Black",
            "badge": "",
            "price": "$420.00",
            "primaryImage": "/shopify-ref/prestige/Backpack-Daim-Noir-01_0690553b-f1b2-467d-b990-eb_df5c1a.jpg",
            "secondaryImage": "/shopify-ref/prestige/Backpack-Daim-Noir-02-2_1_d3282f1c-c7cc-4c24-bc0_93e90f.jpg",
            "swatches": []
          }
        ],
        "cta": "All men's bags"
      }
    ]
  },
  "overlay1": {
    "desktop": "/shopify-ref/prestige/Image_with_text_overlay_-_Desktop_-_home_58ead8.jpg",
    "mobile": "/shopify-ref/prestige/Image_with_text_overlay_-_Mobile_-_home_c3c81b.jpg",
    "width": 2500,
    "height": 900,
    "subheading": "New product",
    "heading": "Le Backpack",
    "buttonLabel": "Shop",
    "overlay": "rgba(0, 0, 0, 0.2)"
  },
  "richText": {
    "icon": "/shopify-ref/prestige/bag-240px_23d45f.jpg",
    "heading": "Our aim: offer elegant, timeless & functional products",
    "links": [
      "Our story",
      "Commitments"
    ]
  },
  "mediaGrid": [
    {
      "image": "/shopify-ref/prestige/Media_grid_-_women_collection_80fd60.jpg",
      "heading": "Women",
      "colSpan": 8,
      "rowSpan": 2
    },
    {
      "image": "/shopify-ref/prestige/Media_grid_-_men_collection_a80864.jpg",
      "heading": "Men",
      "colSpan": 4,
      "rowSpan": 1
    },
    {
      "image": "/shopify-ref/prestige/Media_grid_-_accessories_eaaa64.jpg",
      "heading": "Accessories",
      "colSpan": 4,
      "rowSpan": 1
    }
  ],
  "marquees": [
    {
      "text": "New: Le Sac Baguette",
      "image": "/shopify-ref/prestige/Scrolling_content_-_home_-_sac._-baguette_48ed51.jpg",
      "direction": "left",
      "muted": false
    },
    {
      "text": "Shop new arrivals",
      "image": "/shopify-ref/prestige/Scrolling_content_-_home_-_new_352e6a.jpg",
      "direction": "right",
      "muted": true
    }
  ],
  "featuredCollections2": {
    "subheading": "Le weekend bag",
    "heading": "Ideal for a weekend outing",
    "tabs": [
      {
        "label": "Ideal for a weekend outing",
        "products": [
          {
            "handle": "le-compact-weekender-buffalo-black",
            "title": "Le Compact Weekender Buffalo Black",
            "badge": "",
            "price": "$470.00",
            "primaryImage": "/shopify-ref/prestige/Le-Compact-Weekender-Buffle-Noir-01_2c0fb581-2bd_870308.jpg",
            "secondaryImage": "/shopify-ref/prestige/Le-Compact-Weekender-Buffle-Noir-02_a0706e23-388_e707a5.jpg",
            "swatches": []
          },
          {
            "handle": "le-compact-weekender-black-pebbled-leather",
            "title": "Le Compact Weekender Black Pebbled Leather",
            "badge": "Best seller",
            "price": "$470.00",
            "primaryImage": "/shopify-ref/prestige/Weekender-Graine-Noir-01_30f52b96-4635-4e78-a3aa_22d413.jpg",
            "secondaryImage": "/shopify-ref/prestige/Weekender-Graine-Noir-03_c4c1cb18-c139-4fab-b283_89af18.jpg",
            "swatches": []
          },
          {
            "handle": "le-compact-weekender-blue-pebbled-leather",
            "title": "Le Compact Weekender Blue Pebbled Leather",
            "badge": "",
            "price": "$470.00",
            "primaryImage": "/shopify-ref/prestige/Weekender-Graine-Bleu-01_3ce2f9ae-8483-4136-9cf1_c07e56.jpg",
            "secondaryImage": "/shopify-ref/prestige/Weekender-Graine-Bleu-03_eb9dd61f-40f8-4d5c-a216_ef9050.jpg",
            "swatches": []
          },
          {
            "handle": "le-compact-weekender-buffalo-brown",
            "title": "Le Compact Weekender Buffalo Brown",
            "badge": "",
            "price": "$470.00",
            "primaryImage": "/shopify-ref/prestige/Le-Compact-Weekender-Buffle-Brun-01_4f3c8d5a-25d_873a3a.jpg",
            "secondaryImage": "/shopify-ref/prestige/Le-Compact-Weekender-Buffle-Brun-02_cb83be45-fb0_3e6a32.jpg",
            "swatches": []
          },
          {
            "handle": "le-compact-weekender-buffalo-khaki",
            "title": "Le Compact Weekender Buffalo Khaki",
            "badge": "",
            "price": "$470.00",
            "primaryImage": "/shopify-ref/prestige/Le-Compact-Weekender-Buffle-Kaki-01_077122a9-b1f_a74fc7.jpg",
            "secondaryImage": "/shopify-ref/prestige/Le-Compact-Weekender-Buffle-Kaki-02_5a50aea7-ac4_fce94b.jpg",
            "swatches": []
          }
        ],
        "cta": ""
      }
    ]
  },
  "videoBanner": {
    "subheading": "Made in Italy",
    "heading": "Finest handmade",
    "poster": "/shopify-ref/prestige/Video_poster_image_-_home_1e24cd.jpg",
    "mp4": "/shopify-ref/prestige/686fc38c1584488793cb47f95193f422.HD-1080p-4.8Mbp_212232.mp4"
  },
  "shopTheLook": {
    "subheading": "Shop",
    "heading": "Our looks",
    "looks": [
      {
        "id": "look-1",
        "image": "/shopify-ref/prestige/Shop_the_look_-_mini_primo_bf0fc1.jpg",
        "hotspots": [
          {
            "top": "35%",
            "left": "24%"
          },
          {
            "top": "51%",
            "left": "67%"
          }
        ],
        "products": [
          {
            "handle": "le-grand-nova-ivory-liege",
            "title": "Le Grand Nova Ivory Liégé",
            "badge": "Best seller",
            "price": "$450.00",
            "primaryImage": "/shopify-ref/prestige/Grand-Nova-Lisse-Ivoire-01_c5e43010-e4a3-4dac-97_175dfd.jpg",
            "secondaryImage": "/shopify-ref/prestige/Grand-Nova-Lisse-Ivoire-02_348ac141-50cb-4494-98_974588.jpg",
            "swatches": []
          },
          {
            "handle": "le-primo-greige-pebbled-leather",
            "title": "Le Primo Greige Pebbled Leather",
            "badge": "",
            "price": "$420.00",
            "primaryImage": "/shopify-ref/prestige/Le-Primo-Graine-Grege-01_dd85fd19-44f2-4e1d-a4ac_c28954.jpg",
            "secondaryImage": "/shopify-ref/prestige/Le-Primo-Graine-Grege-02_e11e2930-e862-43d7-ac51_339854.jpg",
            "swatches": []
          }
        ]
      },
      {
        "id": "look-2",
        "image": "/shopify-ref/prestige/Shop_the_look_-_home_2_4bb388.jpg",
        "hotspots": [
          {
            "top": "58%",
            "left": "35%"
          },
          {
            "top": "75%",
            "left": "69%"
          }
        ],
        "products": [
          {
            "handle": "le-slim-briefcase-khaki-pebbled-leather",
            "title": "Le Slim Briefcase Khaki Pebbled Leather",
            "badge": "New",
            "price": "$420.00",
            "primaryImage": "/shopify-ref/prestige/Weekender-Petit-Graine-Kaki-01_7bfb103e-67af-4e2_529ae5.jpg",
            "secondaryImage": "/shopify-ref/prestige/Weekender-Petit-Graine-Kaki-02_1fb09edf-841a-4ab_847a26.jpg",
            "swatches": []
          },
          {
            "handle": "le-nova-petrol-liege",
            "title": "Le Nova Petrol Liégé",
            "badge": "",
            "price": "$420.00",
            "primaryImage": "/shopify-ref/prestige/Nova-Vert-01_1_55241fb8-6ed6-41c7-9964-8d8f3ed9b_2aeae2.jpg",
            "secondaryImage": "/shopify-ref/prestige/Nova-Vert-02_1_bb71a3ae-dba4-4a37-a5ce-1d510e1ac_9c0386.jpg",
            "swatches": []
          }
        ]
      }
    ]
  },
  "countdownBanner": {
    "desktop": "/shopify-ref/prestige/Countdown_-_Desktop_ebde46.jpg",
    "mobile": "/shopify-ref/prestige/Countdown_-_Mobile_a5bf6e.jpg",
    "width": 3200,
    "height": 1200,
    "subheading": "Limited time only",
    "heading": "Super Sale\nUp to 40% off",
    "body": "Shop our selection of exclusive handbags and backpacks at reduced price during the Super Sale. Hurry up!",
    "buttonLabel": "Shop now"
  },
  "multipleMedia": {
    "images": [
      "/shopify-ref/prestige/Multiple_media_with_text_-_Portrait_-_home_1_c62e7b.jpg",
      "/shopify-ref/prestige/Multiple_media_with_text_-_Portrait_-_home_2_01f41e.jpg"
    ],
    "subheading": "Collaboration",
    "heading": "Léo et Violette x Wendy Swan",
    "body": "Dalia was born from the encounter between Wendy and Léo et Violette. Wendy's minimalist and elegant universe corresponds perfectly to the spirit of Léo et Violette.",
    "buttonLabel": "Discover"
  },
  "beforeAfter": {
    "subheading": "Le Dalia",
    "heading": "Choose your colour",
    "beforeImage": "/shopify-ref/prestige/Before_-_Desktop_57409e.jpg",
    "afterImage": "/shopify-ref/prestige/After_-_Desktop_a6b79a4e-dcad-4761-9811-c1386231_2fa7d1.jpg",
    "beforeLabel": "Almond green Liégé",
    "afterLabel": "Blue denim Liégé",
    "linkLabel": "View product"
  },
  "scrollStory": {
    "bgDesktop": "/shopify-ref/prestige/Images_with_text_scroll_-_Background_image_-_Des_a548bb.jpg",
    "bgMobile": "/shopify-ref/prestige/Images_with_text_scroll_-_Background_image_-_Mob_6f0cb0.jpg",
    "items": [
      {
        "image": "/shopify-ref/prestige/Images_with_text_scroll_-_Image_-_home_1_c781de.jpg",
        "subheading": "#1",
        "heading": "The Design",
        "body": "At Léo et Violette, we create our bags with you in mind. All our products are imagined and designed in Paris, in our offices on rue Sainte-Anne. Most of the time, an idea for a model comes from a need that you have expressed to us through the various feedbacks we collect throughout the year.",
        "linkLabel": "Learn more"
      },
      {
        "image": "/shopify-ref/prestige/Images_with_text_scroll_-_Image_-_home_2_7d3d69.jpg",
        "subheading": "#2",
        "heading": "Our commitments",
        "body": "At Léo et Violette, from day one we have made responsibility part of our values. Towards you, and also towards the environment through the way we produce our collections. From design to distribution, we take the greatest care with our products, which reflect our values: timeless, quality, at the right price.",
        "linkLabel": "Learn more"
      }
    ]
  },
  "blogPosts": {
    "subheading": "News",
    "heading": "From the blog",
    "ctaLabel": "Discover all our stories",
    "posts": [
      {
        "image": "/shopify-ref/prestige/Featured_image-_How_to_choose_your_business_bag_fc1bc7.jpg",
        "category": "Product",
        "title": "How to choose your business bag",
        "linkLabel": "Read more"
      },
      {
        "image": "/shopify-ref/prestige/Featured_image_-_A_day_in_Etretat_36e127.jpg",
        "category": "Story",
        "title": "A shooting day in Etretat",
        "linkLabel": "Read more"
      },
      {
        "image": "/shopify-ref/prestige/Featured_image_-_Focus_on_your_new_favorite__Le__f0d2be.jpg",
        "category": "Product",
        "title": "Focus on your new favorite: Le Gianni",
        "linkLabel": "Read more"
      }
    ]
  },
  "featuredProduct": {
    "subheading": "Our selection",
    "heading": "Product of the week",
    "handle": "le-continental-camel-liege",
    "badge": "New",
    "title": "Le Continental Camel Liégé",
    "price": "$200.00",
    "description": "Continental wallet in calfskin. Inside zip pocket for coins. 2 flat pockets for checks or bills. Leather lining. Heat embossed logo.",
    "colorLabel": "Camel Liégé",
    "images": [
      "/shopify-ref/prestige/Le-Continental-Sienne-01_623cec76-7c79-4a8f-a90b_e02e43.jpg",
      "/shopify-ref/prestige/Le-Continental-Sienne-02_22af43f0-bf6f-4310-8542_8ba700.jpg",
      "/shopify-ref/prestige/Le-Continental-Sienne-03_e5720073-449c-413b-8d91_8632bd.jpg",
      "/shopify-ref/prestige/CROPFICHEPRODUIT_e0904a12-0fa0-4a9b-997a-22b8f57_49af15.jpg",
      "/shopify-ref/prestige/CROPFICHEPRODUIT2_0b1fed55-cf21-4831-ae13-5c49cc_d2779b.jpg"
    ],
    "swatches": [
      {
        "label": "Camel Liégé",
        "image": "/shopify-ref/prestige/camel-liege_cb8e66.png"
      }
    ]
  },
  "imageWithTextBlock": {
    "desktop": "/shopify-ref/prestige/Image_with_text_overlay_-_Desktop_-_leather_cfcd75.jpg",
    "mobile": "/shopify-ref/prestige/Image_with_text_overlay_-_Mobile_-_leather_4805c1.jpg",
    "width": 2500,
    "height": 900,
    "heading": "Materials",
    "body": "We only work with the best leather, chosen in collaboration with our factory. Made in Italy.",
    "linkLabel": "Learn more"
  },
  "testimonials": [
    {
      "quote": "The GQ choice: \"black or green, with its leather both flexible and rigid, small Binder protects your equipment in dedicated compartments\"",
      "logo": "/shopify-ref/prestige/GQ_f8752956-3d3d-4641-b56b-11aa8f575ad0_03e4c2.png",
      "brand": "GQ"
    },
    {
      "quote": "Le Petit Violette redefined women elegancy. Its high quality leather and convenient interior make it perfect for an everyday usage!",
      "logo": "/shopify-ref/prestige/farfetch_918705ce-3e92-4233-b030-82a21ada45c6_9fbd1e.png",
      "brand": "Farfetch"
    },
    {
      "quote": "Le Nouveau Cartable is perfectly sized, even holds my water bottle. And the leather just looks super rich and luxurious. Most awesome product I've tested!",
      "logo": "/shopify-ref/prestige/forbes_d342321b-285c-4e83-bd44-37953300a262_cb666b.png",
      "brand": "Forbes"
    }
  ],
  "timeline": [
    {
      "year": "2013",
      "desktop": "/shopify-ref/prestige/Timeline_-_Desktop_-_2013_e1daf994-0b5b-4e84-99e_ef085e.jpg",
      "mobile": "/shopify-ref/prestige/Timeline_-_Mobile_-_2013_7bc40b.jpg",
      "width": 1200,
      "height": 1073,
      "subheading": "First product",
      "heading": "Le Petit Cartable",
      "body": "Leo et Violette's story is ours. We are Léo Dominguez & Violette Polchi. Two Parisian lovers sharing our life for more than 8 years. Ever since we met, we always had the dream to develop a project together. By creating Le petit cartable in January 2013, we started to realize this dream. Our first Kickstarter campaign is launched!"
    },
    {
      "year": "2014",
      "desktop": "/shopify-ref/prestige/Timeline_-_Desktop_-_2014_cacce574-d648-4c1e-885_c067dd.jpg",
      "mobile": "/shopify-ref/prestige/Timeline_-_Mobile_-_2014_602e54.jpg",
      "width": 1200,
      "height": 1073,
      "subheading": "Our vision",
      "heading": "Transparency",
      "body": "No intermediaries and no wholesalers. So no excessive margins. It's just between you and us. And this is what allows us to offer you a quality product at an affordable price. Welcome to the fashion of the 21st century."
    },
    {
      "year": "2015",
      "desktop": "/shopify-ref/prestige/Timeline_-_Desktop_-_2015_f49e92.jpg",
      "mobile": "/shopify-ref/prestige/Timeline_-_Mobile_-_2015_cf7541.jpg",
      "width": 1200,
      "height": 1073,
      "subheading": "New factory",
      "heading": "Relationship",
      "body": "Our workshop is located next to Naples, Italy. It was founded in the early 1980s by Dino Levorino, a craftsman well known for his know-how. The workshop was taken over by his son Gennaro, with whom we talk every day, about the production and the design of new models. More than just a factory, they are real partners who have shared Leo et Violette's vision."
    },
    {
      "year": "2017",
      "desktop": "/shopify-ref/prestige/Timeline_-_Desktop_-_2017_16e83e.jpg",
      "mobile": "/shopify-ref/prestige/Timeline_-_Mobile_-_2017_d315bc.jpg",
      "width": 1200,
      "height": 1073,
      "subheading": "Opening",
      "heading": "Our flagship",
      "body": "Our first Léo et Violette location, right in the heart of Paris. The perfect place to discover and buy the collection. Open Monday to Saturday + Sunday in December."
    },
    {
      "year": "2020",
      "desktop": "/shopify-ref/prestige/Timeline_-_Desktop_-_2020_7540e5.jpg",
      "mobile": "/shopify-ref/prestige/Timeline_-_Mobile_-_2020_37cc48.jpg",
      "width": 1200,
      "height": 1073,
      "subheading": "New idea",
      "heading": "Small Leather Goods",
      "body": "With the success of our bags we wanted to go further by offering small leather goods: wallets, card holders and pouches."
    },
    {
      "year": "2021",
      "desktop": "/shopify-ref/prestige/Timeline_-_Desktop_-_2021_bcd96f.jpg",
      "mobile": "/shopify-ref/prestige/Timeline_-_Mobile_-_2021_60a15d.jpg",
      "width": 1200,
      "height": 1073,
      "subheading": "First collaboration",
      "heading": "Léo et Violette x Wendy Swan",
      "body": "The meeting between Wendy and Léo et Violette gave birth to our new bag: The Dalia. Every detail, from the choice of leather quality to the metal parts, has been carefully thought out."
    }
  ],
  "overlay2": {
    "desktop": "/shopify-ref/prestige/Image_with_text_block_-_Desktop_-_the_dino_f5dc53.jpg",
    "mobile": "/shopify-ref/prestige/Image_with_text_block_-_Mobile_-_the_dino_ffc073.jpg",
    "width": 2500,
    "height": 900,
    "subheading": "The couple",
    "heading": "Léo et violette",
    "body": "We aspire to be a brand of the 21st century: 100% online and without any intermediary. From you to us directly.",
    "overlay": "rgba(0, 0, 0, 0.3)"
  },
  "multiColAbout": {
    "subheading": "About us",
    "heading": "From A to Z",
    "items": [
      {
        "image": "/shopify-ref/prestige/Multi-column_-_commitments_1_004f9f.jpg",
        "heading": "The design",
        "body": "At Léo et Violette, we create our bags with you in mind. All our products are imagined and designed in Paris, in our offices on rue Sainte-Anne."
      },
      {
        "image": "/shopify-ref/prestige/Multi-column_-_home_2_b018c4.jpg",
        "heading": "Materials",
        "body": "Our leathers come exclusively from hides recovered from the food industry. We work exclusively with tanneries in Italy, France and Spain."
      },
      {
        "image": "/shopify-ref/prestige/Multi-column_-_home_3_b75490.jpg",
        "heading": "The know-how",
        "body": "Each step of the manufacturing process is carried out according to the strict specifications of the leatherworker's craft."
      }
    ]
  },
  "newsletterBanner": {
    "desktop": "/shopify-ref/prestige/Image_with_text_overlay_-_Desktop_-_faq_419bf819_4e2db6.jpg",
    "mobile": "/shopify-ref/prestige/Image_with_text_overlay_-_Mobile_-_faq_32978f71-_100fd1.jpg",
    "width": 2500,
    "height": 900,
    "subheading": "Keep me updated",
    "heading": "Newsletter",
    "body": "Subscribe to get notified about product launches, special offers and company news.",
    "placeholder": "E-mail",
    "buttonLabel": "Subscribe"
  },
  "socialGrid": {
    "subheading": "Join us",
    "heading": "@leoetviolette",
    "images": [
      "/shopify-ref/prestige/Multi-column_-_image1_682b14.jpg",
      "/shopify-ref/prestige/Multi-column_-_image2_9bf1ca.jpg",
      "/shopify-ref/prestige/Multi-column_-_image3_b23312.jpg",
      "/shopify-ref/prestige/Multi-column_-_image4_ec5752.jpg",
      "/shopify-ref/prestige/Multi-column_-_image5_3f2843.jpg"
    ]
  },
  "textWithIcons": [
    {
      "icon": "box",
      "title": "Express delivery",
      "body": "DHL express delivery worldwide"
    },
    {
      "icon": "return",
      "title": "Free returns",
      "body": "Free return for 30 days for any order delivered in France"
    },
    {
      "icon": "support",
      "title": "Available customer service",
      "body": "Available via Whatsapp on +33123456789"
    },
    {
      "icon": "lock",
      "title": "Payment in 3x",
      "body": "Take advantage of a payment in 3x without fees from $100 of purchase"
    }
  ]
} as const;
