/* Auto-generated & verified from official Creative (Chalk) Shopify demo HTML/CSS.
 * Every image, video, and font path points strictly to local files under /shopify-ref/creative/ and /fonts/creative/.
 */

export interface CreativeBadge {
  kind: "organic" | "low_stock" | "sold_out" | "discount" | "neutral";
  text: string;
}

export interface CreativeSwatch {
  id: string;
  label: string;
  color: string;
  image: string;
}

export interface CreativeProductItem {
  handle: string;
  title: string;
  price: string;
  badges: CreativeBadge[];
  primaryImage: string;
  secondaryImage: string;
  swatches: CreativeSwatch[];
  moreCount: string;
  extraGallery: string[];
}

export interface CreativeCollectionTab {
  id: string;
  label: string;
  accentColor: string;
  products: CreativeProductItem[];
}

export interface CreativeHeroSlide {
  id: string;
  desktopImage: string;
  mobileImage: string;
  desktopPosition: string;
  mobilePosition: string;
  align: "bottom-left" | "bottom-right" | "center";
  title: string;
  body: string;
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
}

export interface CreativeStoreLocation {
  id: string;
  name: string;
  addressLines: string[];
  hoursLines: string[];
  mapImage: string;
  directionsUrl: string;
}

export const CREATIVE_STAGE1_DATA = {
  "announcements": [
    {
      "id": "fit",
      "icon": "shirt",
      "text": "Designed to fit and flatter your body"
    },
    {
      "id": "ship",
      "icon": "ship",
      "text": "We ship worldwide - for free"
    },
    {
      "id": "repair",
      "icon": "repair",
      "text": "Return and repair service available"
    }
  ],
  "header": {
    "logoDark": "/shopify-ref/creative/Chalk_logo_futura_black_00851371-cb51-487c-9ba7-_4b2ef2.png",
    "logoWhite": "/shopify-ref/creative/Chalk_logo_futura_white_5a85d0f6-56c3-4f37-9694-_ce8cbe.png",
    "navItems": [
      {
        "label": "Store",
        "href": "/catalog",
        "megaKey": "store"
      },
      {
        "label": "Collections",
        "href": "/catalog",
        "megaKey": "collections"
      },
      {
        "label": "Blog",
        "href": "/pages/blog",
        "megaKey": ""
      },
      {
        "label": "Theme features",
        "href": "/pages/theme-features",
        "megaKey": ""
      },
      {
        "label": "Demos",
        "href": "/catalog",
        "megaKey": ""
      },
      {
        "label": "Sale",
        "href": "/collections/on-sale",
        "megaKey": ""
      }
    ],
    "storeMega": {
      "columns": [
        {
          "heading": "Tops",
          "links": [
            {
              "label": "Everything",
              "href": "/catalog"
            },
            {
              "label": "Jackets & Overshirts",
              "href": "/collections/jackets-overshirts"
            },
            {
              "label": "Shirts",
              "href": "/collections/shirts"
            },
            {
              "label": "Sweatshirts",
              "href": "/collections/sweatshirts"
            },
            {
              "label": "Tees",
              "href": "/collections/tees"
            }
          ]
        },
        {
          "heading": "Bottoms",
          "links": [
            {
              "label": "Socks",
              "href": "/collections/socks"
            },
            {
              "label": "Pants",
              "href": "/collections/pants-shorts"
            },
            {
              "label": "Shorts",
              "href": "/collections/pants-shorts"
            }
          ]
        },
        {
          "heading": "Browse",
          "links": [
            {
              "label": "All products",
              "href": "/catalog"
            },
            {
              "label": "Journal",
              "href": "/pages/blog"
            },
            {
              "label": "On sale",
              "href": "/collections/on-sale"
            }
          ]
        },
        {
          "heading": "Help",
          "links": [
            {
              "label": "FAQ",
              "href": "/pages/faq"
            },
            {
              "label": "Terms & conditions",
              "href": "/pages/faq"
            },
            {
              "label": "About us",
              "href": "/pages/about"
            },
            {
              "label": "Contact us",
              "href": "/pages/contact"
            }
          ]
        }
      ],
      "promos": [
        {
          "title": "Bestsellers",
          "href": "/collections/jackets-overshirts",
          "image": "/shopify-ref/creative/mega_image_3_659221.jpg"
        },
        {
          "title": "New arrivals",
          "href": "/collections/organic",
          "image": "/shopify-ref/creative/mega_image_01_eeff64.jpg"
        }
      ]
    },
    "collectionsMega": [
      {
        "title": "Jackets & Overshirts",
        "href": "/collections/jackets-overshirts",
        "image": "/shopify-ref/creative/jackets_236285.webp"
      },
      {
        "title": "Pants & Shorts",
        "href": "/collections/pants-shorts",
        "image": "/shopify-ref/creative/trousers_df25e6.webp"
      },
      {
        "title": "Shirts",
        "href": "/collections/shirts",
        "image": "/shopify-ref/creative/shirts_da85f9.webp"
      },
      {
        "title": "Sweatshirts",
        "href": "/collections/sweatshirts",
        "image": "/shopify-ref/creative/sweats_6aa31e.webp"
      },
      {
        "title": "Tees",
        "href": "/collections/tees",
        "image": "/shopify-ref/creative/tees_4b871d.webp"
      },
      {
        "title": "Socks",
        "href": "/collections/socks",
        "image": "/shopify-ref/creative/54514046_804239353283758_3541800331171395584_n_bb048e.jpg"
      }
    ]
  },
  "heroSlides": [
    {
      "id": "slide-0",
      "desktopImage": "/shopify-ref/creative/form_header_9_fd1c9b7c-80a9-4ac2-9548-c3e29cbbfa_587571.jpg",
      "mobileImage": "/shopify-ref/creative/form_header_10_mobile_660eac.jpg",
      "desktopPosition": "50% 2%",
      "mobilePosition": "39% 2%",
      "align": "bottom-left",
      "title": "Timeless style",
      "body": "Soft, warm and comfortable, our jackets work equally as a top layer or middle layer during colder weather. A versatile classic.",
      "primaryCta": {
        "label": "Shop men's",
        "href": "/collections/jackets-overshirts"
      },
      "secondaryCta": {
        "label": "Shop sale",
        "href": "/collections/on-sale"
      }
    },
    {
      "id": "slide-1",
      "desktopImage": "/shopify-ref/creative/form_header_13_d4115f85-4873-4c5d-806f-d01a73ccb_828976.jpg",
      "mobileImage": "/shopify-ref/creative/form_header_mobile_13_eaf52222-4e51-4c21-ab8b-63_ddd5b7.jpg",
      "desktopPosition": "50% 3%",
      "mobilePosition": "45% 3%",
      "align": "bottom-right",
      "title": "Less but better",
      "body": "We’re continually pushing to reduce our footprint by choosing recycled or natural fibres and non-toxic natural dye processes.",
      "primaryCta": {
        "label": "See more",
        "href": "/collections/shirts"
      },
      "secondaryCta": {
        "label": "On sale",
        "href": "/collections/pants-shorts"
      }
    },
    {
      "id": "slide-2",
      "desktopImage": "/shopify-ref/creative/form_header_11_f3045cf1-7660-4fee-b6da-72bf27c7a_716c2a.jpg",
      "mobileImage": "/shopify-ref/creative/form_header_11_mobile_4770ee2d-befc-4f1d-ad72-25_4bca2c.jpg",
      "desktopPosition": "50% 3%",
      "mobilePosition": "54% 1%",
      "align": "center",
      "title": "More care",
      "body": "Natural fibers, employing less wasteful materials and conserving water and energy means a smaller environmental impact.",
      "primaryCta": {
        "label": "Shop shirts",
        "href": "/collections/shirts"
      },
      "secondaryCta": {
        "label": "Shop pants",
        "href": "/collections/pants-shorts"
      }
    }
  ],
  "demoBanner": {
    "prefix": "This is a demonstration store. You can purchase beautiful products like these from our friends at ",
    "linkLabel": "Form & Thread",
    "suffix": "."
  },
  "featuredCollections1": {
    "heading": "Get the goods",
    "tabs": [
      {
        "id": "jackets-overshirts",
        "label": "Jackets & Overshirts",
        "accentColor": "",
        "products": [
          {
            "handle": "canvas-atelier-overshirt",
            "title": "Canvas Atelier Overshirt",
            "price": "€84,95",
            "badges": [
              {
                "kind": "low_stock",
                "text": "low stock"
              }
            ],
            "primaryImage": "/shopify-ref/creative/avoatelierovershirt7_bf4a1dcd-aedb-4d0e-a31b-e77_518871.png",
            "secondaryImage": "/shopify-ref/creative/404-B78_5a1cd34e-30b2-4bd0-ada6-7305d82c5880_d4cf19.jpg",
            "swatches": [
              {
                "id": "dijon",
                "label": "Dijon",
                "color": "rgb(194, 131, 55)",
                "image": ""
              },
              {
                "id": "fjord-blue",
                "label": "Fjord Blue",
                "color": "rgb(113, 126, 165)",
                "image": ""
              },
              {
                "id": "avocado",
                "label": "Avocado",
                "color": "rgb(124, 119, 55)",
                "image": ""
              },
              {
                "id": "indigo-blue",
                "label": "Indigo Blue",
                "color": "rgb(52, 69, 72)",
                "image": ""
              },
              {
                "id": "soft-black",
                "label": "Soft Black",
                "color": "rgb(33, 33, 33)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "mechanics-overshirt",
            "title": "Mechanic Overshirt",
            "price": "€84,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/NavyMechanicsOvershirt3_88f405.png",
            "secondaryImage": "/shopify-ref/creative/FjordBlueMechanicsOvershirt_ca387b.png",
            "swatches": [
              {
                "id": "avocado",
                "label": "Avocado",
                "color": "rgb(124, 119, 55)",
                "image": ""
              },
              {
                "id": "soft-black",
                "label": "Soft Black",
                "color": "rgb(33, 33, 33)",
                "image": ""
              },
              {
                "id": "pine",
                "label": "Pine",
                "color": "rgb(71, 84, 80)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "gallery-jacket",
            "title": "Gallery Jacket",
            "price": "€93,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/fjordbluegalleryjacket2_c1e545.png",
            "secondaryImage": "/shopify-ref/creative/PineGalleryJacket_a6bc28.png",
            "swatches": [
              {
                "id": "soft-black",
                "label": "Soft Black",
                "color": "rgb(33, 33, 33)",
                "image": ""
              },
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": ""
              },
              {
                "id": "avocado",
                "label": "Avocado",
                "color": "rgb(124, 119, 55)",
                "image": ""
              },
              {
                "id": "pine",
                "label": "Pine",
                "color": "rgb(71, 84, 80)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "utility-baseball-jacket",
            "title": "Utility Baseball Jacket",
            "price": "€93,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/navybaseball3_886e29.png",
            "secondaryImage": "/shopify-ref/creative/SlateBaseballUtilityOvershirtJacket_256953.png",
            "swatches": [
              {
                "id": "indigo",
                "label": "Indigo",
                "color": "rgb(63, 76, 99)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "poplin-liner-jacket",
            "title": "Poplin Liner Jacket",
            "price": "€84,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/SoftBlackLinerJacket3_61b583.png",
            "secondaryImage": "/shopify-ref/creative/SoftBlackLinerJacket5_c64f4e.png",
            "swatches": [
              {
                "id": "pine",
                "label": "Pine",
                "color": "rgb(71, 84, 80)",
                "image": ""
              },
              {
                "id": "avocado",
                "label": "Avocado",
                "color": "rgb(124, 119, 55)",
                "image": ""
              },
              {
                "id": "soft-black",
                "label": "Soft Black",
                "color": "rgb(33, 33, 33)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "chambray-atelier-overshirt",
            "title": "Chambray Atelier Overshirt",
            "price": "€84,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/ChambrayAtelier6_c7aece.png",
            "secondaryImage": "/shopify-ref/creative/ChambrayAtelier8_01043a.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": "/shopify-ref/creative/ChambrayAtelier6_c7aece.png"
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "twill-artists-jacket",
            "title": "Organic Twill Artist Jacket",
            "price": "€93,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/pineartistjacket6_034c57.png",
            "secondaryImage": "/shopify-ref/creative/FjordBlueArtistJacket_e48349.png",
            "swatches": [
              {
                "id": "soft-black",
                "label": "Soft Black",
                "color": "rgb(33, 33, 33)",
                "image": ""
              },
              {
                "id": "pine",
                "label": "Pine",
                "color": "rgb(71, 84, 80)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "oregon-stripe-atelier-overshirt",
            "title": "Oregon Stripe Atelier Overshirt",
            "price": "€93,95",
            "badges": [
              {
                "kind": "low_stock",
                "text": "low stock"
              }
            ],
            "primaryImage": "/shopify-ref/creative/NavyOregonAtelier6_eb4b1a.png",
            "secondaryImage": "/shopify-ref/creative/NavyOregonAtelierOvershirt_4f31db.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "corduroy-gallery-jacket",
            "title": "Corduroy Gallery Jacket",
            "price": "€93,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/navycordaglleryjacket_c6cd76.png",
            "secondaryImage": "/shopify-ref/creative/ForestCorduroyGalleryJacket_ea9923.png",
            "swatches": [
              {
                "id": "pine",
                "label": "Pine",
                "color": "rgb(71, 84, 80)",
                "image": ""
              },
              {
                "id": "forest",
                "label": "Forest",
                "color": "rgb(36, 44, 44)",
                "image": "/shopify-ref/creative/ForestCorduroyGalleryJacket_ea9923.png"
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "jumbo-cord-atelier-overshirt",
            "title": "Jumbo Cord Atelier Overshirt",
            "price": "€93,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/AvocadoCordAtelier1_2b8570.png",
            "secondaryImage": "/shopify-ref/creative/AvoCordAtelier2_44482d.png",
            "swatches": [
              {
                "id": "dijon",
                "label": "Dijon",
                "color": "rgb(194, 131, 55)",
                "image": ""
              },
              {
                "id": "avocado",
                "label": "Avocado",
                "color": "rgb(124, 119, 55)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "soft-check-atelier-overshirt",
            "title": "Soft Check Atelier Overshirt",
            "price": "€93,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/SoftCheckAtelierOvershirt1_581fda.png",
            "secondaryImage": "/shopify-ref/creative/SoftCheckAtelierOvershirt2_e4de41.png",
            "swatches": [
              {
                "id": "navy-tan",
                "label": "Navy & Tan",
                "color": "linear-gradient(135deg, #1f2a3c 50%, #c8a986 50%)",
                "image": "/shopify-ref/creative/SoftCheckAtelierOvershirt1_581fda.png"
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "lightweight-check-atelier-overshirt",
            "title": "Lightweight Check Atelier Overshirt",
            "price": "€93,95",
            "badges": [
              {
                "kind": "sold_out",
                "text": "Sold Out"
              },
              {
                "kind": "low_stock",
                "text": "low stock"
              }
            ],
            "primaryImage": "/shopify-ref/creative/MarasatwillAtelierOvershirt1_9920e0.png",
            "secondaryImage": "/shopify-ref/creative/MarasatwillAtelierOvershirt3_86435d.png",
            "swatches": [
              {
                "id": "navy-black",
                "label": "Navy & Black",
                "color": "linear-gradient(135deg, #1f2a3c 50%, #1c1c1c 50%)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "indigo-denim-studio-overshirt",
            "title": "Indigo Denim Studio Overshirt",
            "price": "€93,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/indigodenimstudioovershirt3_d2b79b.png",
            "secondaryImage": "/shopify-ref/creative/IndigoDenimStudioOvershirt_f8b8a3.png",
            "swatches": [
              {
                "id": "indigo",
                "label": "Indigo",
                "color": "rgb(63, 76, 99)",
                "image": "/shopify-ref/creative/IndigoDenimStudioOvershirt_f8b8a3.png"
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "chambray-liner-jacket",
            "title": "Chambray Liner Jacket",
            "price": "€74,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/chambraylinerjacket3_0520415e-f4ac-496a-bd0d-092_ed855e.png",
            "secondaryImage": "/shopify-ref/creative/ChambrayLinerflat_21e3a5.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": "/shopify-ref/creative/chambraylinerjacket3_0520415e-f4ac-496a-bd0d-092_ed855e.png"
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "travel-jacket",
            "title": "Technical Travel Jacket",
            "price": "€103,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/navytechnicaltraveljacket1_5a64e2.png",
            "secondaryImage": "/shopify-ref/creative/NavyTravelJacketFlat_29ed7c.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": "/shopify-ref/creative/navytechnicaltraveljacket1_5a64e2.png"
              },
              {
                "id": "olive",
                "label": "Olive",
                "color": "#5d6142",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "oregon-utility-baseball-overshirt",
            "title": "Oregon Utility Baseball Overshirt",
            "price": "€93,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/baseballoregon4_0d8ec8.png",
            "secondaryImage": "/shopify-ref/creative/231-F56_9c2f6e.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "stack-fleece-jacket",
            "title": "Stack Fleece Jacket",
            "price": "€93,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/navystackfleececlosed3_25d8f4.png",
            "secondaryImage": "/shopify-ref/creative/navystackfleececlosed6_cdfc4d.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": "/shopify-ref/creative/navystackfleececlosed3_25d8f4.png"
              },
              {
                "id": "black",
                "label": "Black",
                "color": "#212121",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "pyramid-fleece-jacket",
            "title": "Pyramid Fleece Jacket",
            "price": "€84,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/navypyramidfleece5_b542fa.png",
            "secondaryImage": "/shopify-ref/creative/FORM_AND_THREAD_04327871_8367a7.jpg",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": ""
              },
              {
                "id": "black",
                "label": "Black",
                "color": "#212121",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          }
        ]
      },
      {
        "id": "organic",
        "label": "Organic",
        "accentColor": "",
        "products": [
          {
            "handle": "cord-liner-jacket",
            "title": "Cord Liner Jacket",
            "price": "€84,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/dijoncordlinerjacket2_4912a3.png",
            "secondaryImage": "/shopify-ref/creative/IndigoCordLinerJacket_700822.png",
            "swatches": [
              {
                "id": "dijon",
                "label": "Dijon",
                "color": "rgb(194, 131, 55)",
                "image": ""
              },
              {
                "id": "indigo",
                "label": "Indigo",
                "color": "rgb(63, 76, 99)",
                "image": ""
              },
              {
                "id": "pine",
                "label": "Pine",
                "color": "rgb(71, 84, 80)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "mechanics-overshirt",
            "title": "Mechanic Overshirt",
            "price": "€84,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/NavyMechanicsOvershirt3_88f405.png",
            "secondaryImage": "/shopify-ref/creative/FjordBlueMechanicsOvershirt_ca387b.png",
            "swatches": [
              {
                "id": "avocado",
                "label": "Avocado",
                "color": "rgb(124, 119, 55)",
                "image": ""
              },
              {
                "id": "soft-black",
                "label": "Soft Black",
                "color": "rgb(33, 33, 33)",
                "image": ""
              },
              {
                "id": "pine",
                "label": "Pine",
                "color": "rgb(71, 84, 80)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "lightweight-sweatshirt",
            "title": "Organic Lightweight Sweatshirt",
            "price": "€46,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/smokelightweightsweatshirt3_626fa2.png",
            "secondaryImage": "/shopify-ref/creative/105-B48_MOSS_162d54.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": ""
              },
              {
                "id": "chestnut",
                "label": "Chestnut",
                "color": "rgb(172, 99, 77)",
                "image": ""
              },
              {
                "id": "smoke-grey",
                "label": "Smoke Grey",
                "color": "rgb(175, 175, 170)",
                "image": ""
              },
              {
                "id": "indigo",
                "label": "Indigo",
                "color": "rgb(63, 76, 99)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "twill-artists-jacket",
            "title": "Organic Twill Artist Jacket",
            "price": "€93,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/pineartistjacket6_034c57.png",
            "secondaryImage": "/shopify-ref/creative/FjordBlueArtistJacket_e48349.png",
            "swatches": [
              {
                "id": "soft-black",
                "label": "Soft Black",
                "color": "rgb(33, 33, 33)",
                "image": ""
              },
              {
                "id": "pine",
                "label": "Pine",
                "color": "rgb(71, 84, 80)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "twill-casual-blazer",
            "title": "Organic Twill Casual Blazer",
            "price": "€132,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/MM27412_67fdb5.jpg",
            "secondaryImage": "/shopify-ref/creative/navycasualblazer1_8d1a70.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": "/shopify-ref/creative/MM27412_67fdb5.jpg"
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "essential-sweatshirt-mew",
            "title": "Organic Sweatshirt",
            "price": "€70,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/coconutessentialsweatshirt4_538bfcfb-bf76-4171-9_0b2155.png",
            "secondaryImage": "/shopify-ref/creative/102_B04_NICOTINE_6ceb67e7-ac61-40de-87a7-1593ec3_1b983b.jpg",
            "swatches": [
              {
                "id": "chestnut",
                "label": "Chestnut",
                "color": "rgb(172, 99, 77)",
                "image": ""
              },
              {
                "id": "sulphur",
                "label": "Sulphur",
                "color": "rgb(196, 171, 87)",
                "image": ""
              },
              {
                "id": "coconut",
                "label": "Coconut",
                "color": "rgb(162, 120, 90)",
                "image": ""
              },
              {
                "id": "summer-fjord",
                "label": "Summer Fjord",
                "color": "rgb(101, 125, 171)",
                "image": ""
              },
              {
                "id": "olive",
                "label": "Olive",
                "color": "#5d6142",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "twill-double-pleated-trouser",
            "title": "Organic Twill Double Pleated Pant",
            "price": "€93,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/navy_trouser_1_fa9e91ef-5472-4453-a592-799cc09b5_ebf561.jpg",
            "secondaryImage": "/shopify-ref/creative/502-C21_b4faa9b5-cb19-40ed-add4-b46895761e48_cbd712.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": ""
              },
              {
                "id": "khaki",
                "label": "Khaki",
                "color": "rgb(127, 113, 79)",
                "image": ""
              },
              {
                "id": "black",
                "label": "Black",
                "color": "#212121",
                "image": ""
              },
              {
                "id": "pine",
                "label": "Pine",
                "color": "rgb(71, 84, 80)",
                "image": ""
              },
              {
                "id": "tobacco",
                "label": "Tobacco",
                "color": "rgb(213, 173, 122)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          }
        ]
      },
      {
        "id": "on-sale",
        "label": "On sale",
        "accentColor": "#c00000",
        "products": [
          {
            "handle": "oregon-stripe-atelier-overshirt",
            "title": "Oregon Stripe Atelier Overshirt",
            "price": "€93,95",
            "badges": [
              {
                "kind": "low_stock",
                "text": "low stock"
              }
            ],
            "primaryImage": "/shopify-ref/creative/NavyOregonAtelier6_eb4b1a.png",
            "secondaryImage": "/shopify-ref/creative/NavyOregonAtelierOvershirt_4f31db.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "triple-twists-pack-004",
            "title": "Triple Twists 004 Pack",
            "price": "€28,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/TripleTwistSockPack_e9ba05.png",
            "secondaryImage": "/shopify-ref/creative/TripleTwistSockPack_e9ba05.png",
            "swatches": [
              {
                "id": "multi",
                "label": "Multi",
                "color": "conic-gradient(#c28337 0 90deg, #475450 90deg 180deg, #3f4c63 180deg 270deg, #ac634d 270deg)",
                "image": "/shopify-ref/creative/TripleTwistSockPack_e9ba05.png"
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "essential-sweatshirt-mew",
            "title": "Organic Sweatshirt",
            "price": "€70,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/coconutessentialsweatshirt4_538bfcfb-bf76-4171-9_0b2155.png",
            "secondaryImage": "/shopify-ref/creative/102_B04_NICOTINE_6ceb67e7-ac61-40de-87a7-1593ec3_1b983b.jpg",
            "swatches": [
              {
                "id": "chestnut",
                "label": "Chestnut",
                "color": "rgb(172, 99, 77)",
                "image": ""
              },
              {
                "id": "sulphur",
                "label": "Sulphur",
                "color": "rgb(196, 171, 87)",
                "image": ""
              },
              {
                "id": "coconut",
                "label": "Coconut",
                "color": "rgb(162, 120, 90)",
                "image": ""
              },
              {
                "id": "summer-fjord",
                "label": "Summer Fjord",
                "color": "rgb(101, 125, 171)",
                "image": ""
              },
              {
                "id": "olive",
                "label": "Olive",
                "color": "#5d6142",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "chambray-kyoto-shirt",
            "title": "Chambray Kyoto Shirt",
            "price": "from €61,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/chambraykyoto3_360236.png",
            "secondaryImage": "/shopify-ref/creative/chambraykyoto1_f8b6b6.png",
            "swatches": [
              {
                "id": "blue",
                "label": "Blue",
                "color": "rgb(66, 74, 182)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "twill-double-pleated-trouser",
            "title": "Organic Twill Double Pleated Pant",
            "price": "€93,95",
            "badges": [
              {
                "kind": "organic",
                "text": "organic"
              }
            ],
            "primaryImage": "/shopify-ref/creative/navy_trouser_1_fa9e91ef-5472-4453-a592-799cc09b5_ebf561.jpg",
            "secondaryImage": "/shopify-ref/creative/502-C21_b4faa9b5-cb19-40ed-add4-b46895761e48_cbd712.png",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": ""
              },
              {
                "id": "khaki",
                "label": "Khaki",
                "color": "rgb(127, 113, 79)",
                "image": ""
              },
              {
                "id": "black",
                "label": "Black",
                "color": "#212121",
                "image": ""
              },
              {
                "id": "pine",
                "label": "Pine",
                "color": "rgb(71, 84, 80)",
                "image": ""
              },
              {
                "id": "tobacco",
                "label": "Tobacco",
                "color": "rgb(213, 173, 122)",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "indigo-dyed-drawstring-trouser",
            "title": "True Indigo Drawstring Pant",
            "price": "€84,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/indigodrawstringtrouser1_c011a2.png",
            "secondaryImage": "/shopify-ref/creative/IndigoDrawstringflat_3ca5c3.png",
            "swatches": [
              {
                "id": "indigo",
                "label": "Indigo",
                "color": "rgb(63, 76, 99)",
                "image": "/shopify-ref/creative/IndigoDrawstringflat_3ca5c3.png"
              }
            ],
            "moreCount": "",
            "extraGallery": []
          },
          {
            "handle": "pyramid-fleece-jacket",
            "title": "Pyramid Fleece Jacket",
            "price": "€84,95",
            "badges": [],
            "primaryImage": "/shopify-ref/creative/navypyramidfleece5_b542fa.png",
            "secondaryImage": "/shopify-ref/creative/FORM_AND_THREAD_04327871_8367a7.jpg",
            "swatches": [
              {
                "id": "navy",
                "label": "Navy",
                "color": "#1f2a3c",
                "image": ""
              },
              {
                "id": "black",
                "label": "Black",
                "color": "#212121",
                "image": ""
              }
            ],
            "moreCount": "",
            "extraGallery": []
          }
        ]
      }
    ]
  },
  "saleBanner": {
    "image": "/shopify-ref/creative/christian-holzinger-CUY_YHhCFl4-unsplash_b67d7d.jpg",
    "heading": "Up to 40% off",
    "subheading": "Plus, free shipping on everything",
    "ctaLabel": "Shop the sale",
    "ctaHref": "/collections/on-sale"
  },
  "multiColumnIcons": [
    {
      "id": "happiness",
      "icon": "heart",
      "title": "Happiness guaranteed",
      "body": "If you don't feel the positive vibes after 30 days, we will refund your money, no questions asked."
    },
    {
      "id": "shipping",
      "icon": "ship",
      "title": "Worldwide shipping",
      "body": "We'll have you looking great, no matter where in the world you are, with our quick delivery."
    },
    {
      "id": "service",
      "icon": "chat",
      "title": "Tip top service",
      "body": "Our customer care team is here for you, going beyond what is required to ensure your satisfaction."
    },
    {
      "id": "repair",
      "icon": "repair",
      "title": "Return and repair",
      "body": "Got something that needs fixing? Start your online repair or bring it in to a one of our local stores."
    }
  ],
  "editorialRows": [
    {
      "id": "favourite-shirts",
      "image": "/shopify-ref/creative/105937309_113256983593839_4697175210110644879_n_547d5f.jpg",
      "title": "Favourite shirts",
      "body": "Our shirts are the perfect blend of style and quality. With their stunning modern design and carefully sourced fabric, they're sure to make you look sharp and feel fresh.",
      "ctaLabel": "Shop shirts",
      "ctaHref": "/collections/shirts"
    },
    {
      "id": "for-all-occasions",
      "image": "/shopify-ref/creative/117171616_1037841613329047_4840608768549328744_n_3511ec.jpg",
      "title": "For all occasions",
      "body": "Our shirts can help you make the most of your everyday look. We have slim and regular-fit shirts to match your mood as well as your plans.",
      "ctaLabel": "See the range",
      "ctaHref": "/collections/shirts"
    }
  ],
  "featuredCollections2": {
    "heading": "Perfect pants",
    "products": [
      {
        "handle": "indigo-dyed-drawstring-trouser",
        "title": "True Indigo Drawstring Pant",
        "price": "€84,95",
        "badges": [],
        "primaryImage": "/shopify-ref/creative/indigodrawstringtrouser1_c011a2.png",
        "secondaryImage": "/shopify-ref/creative/IndigoDrawstringflat_3ca5c3.png",
        "swatches": [
          {
            "id": "indigo",
            "label": "Indigo",
            "color": "rgb(63, 76, 99)",
            "image": "/shopify-ref/creative/IndigoDrawstringflat_3ca5c3.png"
          }
        ],
        "moreCount": "",
        "extraGallery": []
      },
      {
        "handle": "twill-double-pleated-trouser",
        "title": "Organic Twill Double Pleated Pant",
        "price": "€93,95",
        "badges": [
          {
            "kind": "organic",
            "text": "organic"
          }
        ],
        "primaryImage": "/shopify-ref/creative/navy_trouser_1_fa9e91ef-5472-4453-a592-799cc09b5_ebf561.jpg",
        "secondaryImage": "/shopify-ref/creative/502-C21_b4faa9b5-cb19-40ed-add4-b46895761e48_cbd712.png",
        "swatches": [
          {
            "id": "navy",
            "label": "Navy",
            "color": "#1f2a3c",
            "image": ""
          },
          {
            "id": "khaki",
            "label": "Khaki",
            "color": "rgb(127, 113, 79)",
            "image": ""
          },
          {
            "id": "black",
            "label": "Black",
            "color": "#212121",
            "image": ""
          },
          {
            "id": "pine",
            "label": "Pine",
            "color": "rgb(71, 84, 80)",
            "image": ""
          },
          {
            "id": "tobacco",
            "label": "Tobacco",
            "color": "rgb(213, 173, 122)",
            "image": ""
          }
        ],
        "moreCount": "",
        "extraGallery": []
      },
      {
        "handle": "twill-double-pleated-trouser-1",
        "title": "Twill Double Pleated Pant",
        "price": "€84,95",
        "badges": [],
        "primaryImage": "/shopify-ref/creative/FormAndThreadModel1070_6d04b6c9-8ffd-4fea-81ee-5_a79e08.png",
        "secondaryImage": "/shopify-ref/creative/502-B40_LIGHT-OLIVE_FRONT_50ee299b-01c7-4904-958_94ec74.png",
        "swatches": [
          {
            "id": "light-olive",
            "label": "Light Olive",
            "color": "rgb(108, 106, 82)",
            "image": "/shopify-ref/creative/502-B40_LIGHT-OLIVE_FRONT_50ee299b-01c7-4904-958_94ec74.png"
          }
        ],
        "moreCount": "",
        "extraGallery": []
      },
      {
        "handle": "cord-double-pleated-trouser",
        "title": "Cord Double Pleated Pant",
        "price": "€84,95",
        "badges": [],
        "primaryImage": "/shopify-ref/creative/ForestPleatedTrouser1_eadbf8.png",
        "secondaryImage": "/shopify-ref/creative/NavyCordPleatedTrouser_e52afb.png",
        "swatches": [
          {
            "id": "forest",
            "label": "Forest",
            "color": "rgb(36, 44, 44)",
            "image": ""
          },
          {
            "id": "tan",
            "label": "Tan",
            "color": "#c8a986",
            "image": ""
          },
          {
            "id": "navy",
            "label": "Navy",
            "color": "#1f2a3c",
            "image": "/shopify-ref/creative/NavyCordPleatedTrouser_e52afb.png"
          }
        ],
        "moreCount": "",
        "extraGallery": []
      },
      {
        "handle": "twill-draw-short",
        "title": "Twill Draw Short",
        "price": "€55,95",
        "badges": [],
        "primaryImage": "/shopify-ref/creative/navyshorts2_56b2f7.png",
        "secondaryImage": "/shopify-ref/creative/PineDrawShort_04d50c.png",
        "swatches": [
          {
            "id": "navy",
            "label": "Navy",
            "color": "#1f2a3c",
            "image": ""
          },
          {
            "id": "fjord-blue",
            "label": "Fjord Blue",
            "color": "rgb(113, 126, 165)",
            "image": ""
          },
          {
            "id": "pine",
            "label": "Pine",
            "color": "rgb(71, 84, 80)",
            "image": "/shopify-ref/creative/PineDrawShort_04d50c.png"
          }
        ],
        "moreCount": "",
        "extraGallery": []
      }
    ]
  },
  "collectionList": [
    {
      "key": "jackets-overshirts",
      "title": "Jackets & Overshirts",
      "href": "/collections/jackets-overshirts",
      "image": "/shopify-ref/creative/ee64a5268bd14f4e81bf6bbd1bdcc32b.thumbnail.00000_abf5b8.jpg",
      "video": "/shopify-ref/creative/ee64a5268bd14f4e81bf6bbd1bdcc32b.HD-1080p-2.5Mbp_56f905.mp4"
    },
    {
      "key": "pants-shorts",
      "title": "Pants & Shorts",
      "href": "/collections/pants-shorts",
      "image": "/shopify-ref/creative/trousers_df25e6.webp",
      "video": ""
    },
    {
      "key": "shirts",
      "title": "Shirts",
      "href": "/collections/shirts",
      "image": "/shopify-ref/creative/shirts_da85f9.webp",
      "video": ""
    },
    {
      "key": "sweatshirts",
      "title": "Sweatshirts",
      "href": "/collections/sweatshirts",
      "image": "/shopify-ref/creative/sweats_6aa31e.webp",
      "video": ""
    },
    {
      "key": "socks",
      "title": "Socks",
      "href": "/collections/socks",
      "image": "/shopify-ref/creative/54514046_804239353283758_3541800331171395584_n_bb048e.jpg",
      "video": ""
    },
    {
      "key": "tees",
      "title": "Tees",
      "href": "/collections/tees",
      "image": "/shopify-ref/creative/tees_4b871d.webp",
      "video": ""
    }
  ],
  "stores": [
    {
      "id": "sf",
      "name": "San Francisco Store",
      "addressLines": [
        "273 Street Lane",
        "San Francisco, CA 94102",
        "(415) 557-4400",
        "store@email.com"
      ],
      "hoursLines": [
        "Monday - Thursday, 12:00 to 23:00",
        "Friday & Saturday, 12:00 to 00:00",
        "Sunday, Closed"
      ],
      "mapImage": "/shopify-ref/creative/Screenshot_2022-10-26_at_10.17.41_e5f294.png",
      "directionsUrl": "https://maps.google.com?daddr=100+Larkin+St,+San+Francisco,+CA+94102,+USA"
    },
    {
      "id": "ventura",
      "name": "Ventura Store",
      "addressLines": [
        "324 E. Main St, Ventura",
        "CA 93001",
        "(805) 643-0737",
        "store@email.com"
      ],
      "hoursLines": [
        "Monday - Thursday, 12:00 to 23:00",
        "Friday & Saturday, 12:00 to 00:00",
        "Sunday, Closed"
      ],
      "mapImage": "/shopify-ref/creative/Screenshot_2022-10-26_at_10.18.37_9d3e2c.png",
      "directionsUrl": "https://maps.google.com?daddr=324+E.+Main+St,+Ventura,+CA+93001,+USA"
    },
    {
      "id": "london",
      "name": "London Store",
      "addressLines": [
        "150 London Wall",
        "London EC2Y 5HN",
        "020 7001 9844",
        "store@email.com"
      ],
      "hoursLines": [
        "Monday - Thursday, 12:00 to 23:00",
        "Friday & Saturday, 12:00 to 00:00",
        "Sunday, Closed"
      ],
      "mapImage": "/shopify-ref/creative/Screenshot_2022-10-26_at_10.20.35_f9cbb6.png",
      "directionsUrl": "https://maps.google.com?daddr=150+London+Wall,+London+EC2Y+5HN,+UK"
    }
  ],
  "newsletter": {
    "heading": "Join our newsletter for 10% off",
    "descriptionPrefix": "We'll email you a voucher worth 10% off your first order over $50. By subscribing you agree to our ",
    "termsLabel": "Terms & Conditions.",
    "placeholder": "email@example.com",
    "buttonLabel": "Subscribe"
  },
  "footer": {
    "browse": [
      {
        "label": "All products",
        "href": "/catalog"
      },
      {
        "label": "On sale",
        "href": "/collections/on-sale"
      },
      {
        "label": "Journal",
        "href": "/pages/blog"
      },
      {
        "label": "About us",
        "href": "/pages/o-nas"
      }
    ],
    "help": [
      {
        "label": "FAQ",
        "href": "/pages/faq"
      },
      {
        "label": "Terms & conditions",
        "href": "/pages/faq"
      },
      {
        "label": "Contact us",
        "href": "/pages/contact"
      },
      {
        "label": "Theme features",
        "href": "/pages/theme-features"
      }
    ],
    "aboutHeading": "About this store",
    "aboutTextPrefix": "This is a demonstration of the Creative theme for Shopify. All products and images are courtesy of our friends at ",
    "aboutLinkLabel": "Form & Thread",
    "contactHeading": "Contact",
    "contactEmail": "support@safeasmilk.co",
    "copyright": "© 2026, Creative Theme Creative",
    "localeLabel": "Netherlands (EUR €)",
    "languageLabel": "English"
  },
  "journalPosts": [
    {
      "id": "natural-dyes",
      "category": "Craft & Fabric",
      "date": "Autumn Journal",
      "title": "Why natural cotton twill ages better with every season",
      "excerpt": "Inside our Portuguese mill partnership: heavy-gauge organic canvas, garment-dyed batches, and low-impact finishing designed for years of everyday wear.",
      "image": "/shopify-ref/creative/105937309_113256983593839_4697175210110644879_n_547d5f.jpg"
    },
    {
      "id": "layering-atelier",
      "category": "Style Guide",
      "date": "Wardrobe Notes",
      "title": "The modern workwear uniform: overshirts, pleats, and knit layers",
      "excerpt": "How to pair our structured Canvas Atelier Overshirt with double-pleated twill trousers for transitional weather without sacrificing silhouette.",
      "image": "/shopify-ref/creative/117171616_1037841613329047_4840608768549328744_n_3511ec.jpg"
    },
    {
      "id": "repair-program",
      "category": "Longevity",
      "date": "Studio Service",
      "title": "Return and repair: extending the life of every garment",
      "excerpt": "Replacing horn buttons, reinforcing workwear seams, and reviving faded indigo — how our in-store repair workshops keep favorites in rotation.",
      "image": "/shopify-ref/creative/mega_image_3_659221.jpg"
    }
  ]
} as const;
