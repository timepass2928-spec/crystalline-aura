import React, { useEffect, useRef, useState } from "react";
import { db } from "./firebase";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
} from "firebase/firestore";

const PRODUCTS_COLLECTION = "products";
const FAVORITES_STORAGE_KEY = "crystalline_aura_favorites_v1";
const CACHE_STORAGE_KEY = "crystalline_aura_products_cache_v1";
const MAX_IMAGE_CHARS = 750000;

const ATELIER_EMAIL = "crystalline2928@gmail.com";
const ATELIER_PASSWORD = "Z@inab2928";

const emptyForm = {
  title: "",
  details: "",
  imageUrl: "",
  productUrl: "",
};

const JEWELLERY_KEYWORDS = [
  "earring",
  "jhumka",
  "hoop",
  "stud",
  "necklace",
  "choker",
  "pendant",
  "chain",
  "ring",
  "bracelet",
  "bangle",
  "kangan",
  "anklet",
  "jewel",
  "jewelry",
  "jewellery",
  "mangtikka",
  "brooch",
];

const BOTTOM_KEYWORDS = [
  "pant",
  "pants",
  "trouser",
  "trousers",
  "jeans",
  "palazzo",
  "skirt",
  "legging",
  "leggings",
  "jogger",
  "joggers",
  "short",
  "shorts",
  "culotte",
  "culottes",
  "dhoti",
];

const BAG_KEYWORDS = [
  "handbag",
  "clutch",
  "tote",
  "sling",
  "purse",
  "potli",
  "bag",
  "backpack",
];

const FOOTWEAR_KEYWORDS = [
  "heel",
  "heels",
  "sandal",
  "sandals",
  "flat",
  "flats",
  "jutti",
  "stiletto",
  "wedge",
  "wedges",
  "shoe",
  "shoes",
  "sneaker",
  "sneakers",
  "loafer",
  "loafers",
  "boot",
  "boots",
];

const EXTRA_ACCESSORY_KEYWORDS = [
  "watch",
  "sunglass",
  "sunglasses",
  "hair clip",
  "scrunchie",
  "belt",
  "scarf",
  "dupatta",
  "shawl",
];

const VIBE_TAGS = [
  {
    label: "Festive & Ethnic",
    words: [
      "kurta",
      "kurti",
      "anarkali",
      "saree",
      "lehenga",
      "palazzo",
      "suit",
      "jhumka",
      "choker",
      "mangtikka",
      "bangle",
      "kangan",
      "potli",
      "jutti",
      "ethnic",
      "festive",
      "embroidered",
      "silk",
      "gold",
    ],
  },
  {
    label: "Brunch & Day",
    words: [
      "floral",
      "kaftan",
      "midi",
      "maxi",
      "dress",
      "top",
      "skirt",
      "co-ord",
      "coord",
      "hoop",
      "stud",
      "tote",
      "sling",
      "sandal",
      "flat",
      "pastel",
      "linen",
      "cotton",
      "day",
      "brunch",
    ],
  },
  {
    label: "Evening & Party",
    words: [
      "gown",
      "satin",
      "sequin",
      "velvet",
      "party",
      "evening",
      "date",
      "cocktail",
      "clutch",
      "heel",
      "stiletto",
      "pendant",
      "bracelet",
      "statement",
      "black",
      "maroon",
      "wine",
    ],
  },
  {
    label: "Everyday Chic",
    words: [
      "jeans",
      "trouser",
      "pant",
      "tee",
      "t-shirt",
      "shirt",
      "top",
      "casual",
      "everyday",
      "daily",
      "watch",
      "stud",
      "chain",
      "ring",
      "flat",
      "sneaker",
      "comfortable",
    ],
  },
];

function normalizeUrl(rawUrl) {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function canonicalLinkKey(rawUrl) {
  const norm = normalizeUrl(rawUrl).toLowerCase();
  if (!norm) return "";
  try {
    const u = new URL(norm);
    const cleanPath = u.pathname.replace(/\/+$/, "");
    return `${u.hostname.replace(/^www\./, "")}${cleanPath}${u.search}`;
  } catch {
    return norm.replace(/\/+$/, "");
  }
}

function shuffleArray(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function suggestDetailsFromTitle(title) {
  const lower = (title || "").toLowerCase();
  if (!lower.trim()) return "";

  const tags = [];
  if (JEWELLERY_KEYWORDS.some((kw) => lower.includes(kw))) {
    tags.push("Jewellery", "Statement Accent");
  } else if (BOTTOM_KEYWORDS.some((kw) => lower.includes(kw))) {
    tags.push("Bottoms", "Versatile Fit");
  } else if (BAG_KEYWORDS.some((kw) => lower.includes(kw))) {
    tags.push("Bag", "Carryall");
  } else if (FOOTWEAR_KEYWORDS.some((kw) => lower.includes(kw))) {
    tags.push("Footwear", "Step Chic");
  } else if (EXTRA_ACCESSORY_KEYWORDS.some((kw) => lower.includes(kw))) {
    tags.push("Accessory", "Finishing Touch");
  } else {
    tags.push("Outfit", "Easy Styling");
  }

  VIBE_TAGS.forEach(({ label, words }) => {
    if (words.some((w) => lower.includes(w))) {
      tags.push(label);
    }
  });

  const uniqueTags = Array.from(new Set(tags)).slice(0, 4);
  return uniqueTags.length ? `Tags: ${uniqueTags.join(" · ")}` : "Curated Piece";
}

function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Please select a valid image file."));
      img.onload = () => {
        const maxSide = 900;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);

        let quality = 0.8;
        let result = canvas.toDataURL("image/jpeg", quality);
        while (result.length > MAX_IMAGE_CHARS && quality > 0.35) {
          quality -= 0.1;
          result = canvas.toDataURL("image/jpeg", quality);
        }
        if (result.length > MAX_IMAGE_CHARS) {
          reject(new Error("Image is still too large. Please pick a smaller photo."));
          return;
        }
        resolve(result);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function HexEmblem({ size = 38 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <polygon
        points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5"
        stroke="#E5B869"
        strokeWidth="1.6"
        fill="#7A1C3B"
      />
      <polygon
        points="24,9 36.8,16.5 36.8,31.5 24,39 11.2,31.5 11.2,16.5"
        stroke="#F6D59B"
        strokeWidth="1"
        fill="none"
      />
      <circle cx="24" cy="24" r="5" stroke="#F6D59B" strokeWidth="1.3" />
      <circle cx="24" cy="24" r="2" fill="#F6D59B" />
    </svg>
  );
}

const css = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#FBF6F3",
    backgroundImage: "radial-gradient(circle at top right, #F4E3DC 0%, #FBF6F3 45%)",
    color: "#2A0D18",
    fontFamily: "Georgia, 'Times New Roman', serif",
    display: "flex",
    flexDirection: "column",
    width: "100%",
    maxWidth: "100vw",
    overflowX: "hidden",
    boxSizing: "border-box",
  },
  sans: { fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  header: {
    background: "radial-gradient(circle at 20% 20%, #8C2347 0%, #5A122A 55%, #3B0A1B 100%)",
    borderBottom: "2px solid #D4A359",
    padding: "20px 14px 22px",
    width: "100%",
    boxSizing: "border-box",
    color: "#FFF9F5",
    boxShadow: "0 10px 30px rgba(59, 10, 27, 0.18)",
  },
  headerInner: { maxWidth: "1280px", margin: "0 auto", width: "100%", boxSizing: "border-box" },
  brandRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "16px",
  },
  brandLeft: { display: "flex", alignItems: "center", gap: "12px", minWidth: 0 },
  brandTitle: {
    margin: 0,
    fontSize: "19px",
    letterSpacing: "0.24em",
    fontWeight: 500,
    color: "#FFF9F5",
    textTransform: "uppercase",
    textShadow: "0 2px 10px rgba(0,0,0,0.25)",
  },
  stealthAtelierBtn: {
    background: "none",
    border: "none",
    padding: "4px 6px",
    fontSize: "10px",
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    color: "#FFF9F5",
    opacity: 0.25,
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    flexShrink: 0,
  },
  searchBarBox: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    backgroundColor: "#FFFDFB",
    border: "1.5px solid #E5B869",
    borderRadius: "999px",
    padding: "10px 16px",
    width: "100%",
    boxSizing: "border-box",
    boxShadow: "0 8px 24px rgba(34, 6, 16, 0.22)",
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    width: "100%",
    border: "none",
    outline: "none",
    backgroundColor: "transparent",
    color: "#2A0D18",
    fontSize: "14px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  countText: {
    fontSize: "12px",
    color: "#7C1D3E",
    fontWeight: 600,
    whiteSpace: "nowrap",
    flexShrink: 0,
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  ribbon: {
    backgroundColor: "#F4E4DC",
    borderBottom: "1px solid #E5C8B8",
    padding: "11px 14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    flexWrap: "wrap",
    textAlign: "center",
    fontSize: "12.5px",
    letterSpacing: "0.05em",
    color: "#5A122A",
    fontStyle: "italic",
    fontFamily: "Georgia, 'Times New Roman', serif",
  },
  main: {
    flex: 1,
    maxWidth: "1280px",
    width: "100%",
    margin: "0 auto",
    padding: "20px 12px 44px",
    boxSizing: "border-box",
  },
  toolbarRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    flexWrap: "wrap",
    marginBottom: "16px",
  },
  heartBtn: {
    width: "28px",
    height: "28px",
    borderRadius: "999px",
    border: "1px solid #DFC2A8",
    backgroundColor: "#FFFDFB",
    color: "#8E2245",
    fontSize: "13px",
    lineHeight: 1,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  productGrid: {
    display: "grid",
    gridTemplateColumns: "var(--ca-cols, repeat(2, minmax(0, 1fr)))",
    gap: "var(--ca-gap, 12px)",
    width: "100%",
    boxSizing: "border-box",
  },
  productCard: {
    backgroundColor: "#FFFFFF",
    border: "1px solid #EAD6CE",
    borderRadius: "16px",
    padding: "var(--ca-card-pad, 8px)",
    minWidth: 0,
    width: "100%",
    boxSizing: "border-box",
    boxShadow: "0 8px 22px rgba(90, 18, 42, 0.07)",
    transition: "transform 0.25s ease, box-shadow 0.25s ease, border-color 0.25s ease",
    display: "flex",
    flexDirection: "column",
  },
  productCardHover: {
    transform: "translateY(-5px)",
    boxShadow: "0 16px 32px rgba(90, 18, 42, 0.15)",
    borderColor: "#D4A359",
  },
  photoFrame: {
    position: "relative",
    backgroundColor: "#F8ECE7",
    borderRadius: "12px",
    overflow: "hidden",
    aspectRatio: "4 / 4.5",
    width: "100%",
    marginBottom: "9px",
    boxSizing: "border-box",
    border: "1px solid #F1DDD4",
    cursor: "pointer",
  },
  productImg: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
    transition: "transform 0.4s ease",
  },
  cardHeartOverlay: {
    position: "absolute",
    top: "7px",
    right: "7px",
    width: "28px",
    height: "28px",
    borderRadius: "999px",
    border: "1px solid #D4A359",
    backgroundColor: "rgba(255, 253, 251, 0.92)",
    color: "#8E2245",
    fontSize: "13px",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  },
  quickLookPill: {
    position: "absolute",
    bottom: "7px",
    right: "7px",
    backgroundColor: "rgba(255, 253, 251, 0.92)",
    color: "#5A122A",
    border: "1px solid #D4A359",
    borderRadius: "999px",
    padding: "4px 8px",
    fontSize: "8.5px",
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    fontWeight: 600,
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  productTitle: {
    margin: "0 0 6px",
    fontSize: "var(--ca-title-size, 13.5px)",
    lineHeight: 1.32,
    fontWeight: 500,
    color: "#2A0D18",
    wordBreak: "break-word",
    cursor: "pointer",
  },
  productDetails: {
    margin: "0 0 10px",
    fontSize: "12px",
    lineHeight: 1.45,
    color: "#5C3A47",
    whiteSpace: "pre-line",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    flex: 1,
  },
  cardActionsRow: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    marginTop: "auto",
    flexWrap: "wrap",
  },
  buyBtn: {
    flex: "0 0 auto",
    height: "36px",
    minHeight: "36px",
    maxHeight: "36px",
    width: "100%",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "5px",
    background: "linear-gradient(135deg, #6E1835 0%, #96244A 100%)",
    color: "#FFF9F5",
    border: "1px solid #C8964E",
    borderRadius: "999px",
    padding: "0 12px",
    fontSize: "9.5px",
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    textDecoration: "none",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
    whiteSpace: "nowrap",
  },
  peekBtn: {
    backgroundColor: "#FDF5F0",
    color: "#6E1835",
    border: "1px solid #DFC2A8",
    borderRadius: "999px",
    padding: "8px 10px",
    fontSize: "9.5px",
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    whiteSpace: "nowrap",
  },
  modalBackdrop: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(28, 6, 14, 0.68)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "16px",
    zIndex: 60,
  },
  modalCard: {
    backgroundColor: "#FFFDFB",
    border: "2px solid #D4A359",
    borderRadius: "24px",
    maxWidth: "520px",
    width: "100%",
    maxHeight: "90vh",
    overflowY: "auto",
    padding: "18px",
    boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
    boxSizing: "border-box",
  },
  card: {
    backgroundColor: "#FFFFFF",
    border: "1px solid #EAD6CE",
    borderRadius: "18px",
    padding: "18px",
    width: "100%",
    maxWidth: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
    boxShadow: "0 6px 18px rgba(90, 18, 42, 0.05)",
  },
  fieldGroup: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
  },
  label: {
    fontSize: "11px",
    letterSpacing: "0.16em",
    textTransform: "uppercase",
    color: "#7C1D3E",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  input: {
    display: "block",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    padding: "12px 14px",
    borderRadius: "12px",
    border: "1px solid #E2C8BC",
    backgroundColor: "#FFFDFB",
    color: "#2A0D18",
    fontSize: "14px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    outline: "none",
    boxSizing: "border-box",
  },
  textarea: {
    display: "block",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    minHeight: "86px",
    padding: "12px 14px",
    borderRadius: "12px",
    border: "1px solid #E2C8BC",
    backgroundColor: "#FFFDFB",
    color: "#2A0D18",
    fontSize: "14px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    resize: "vertical",
    outline: "none",
    boxSizing: "border-box",
  },
  uploadZone: {
    border: "1px dashed #C8964E",
    backgroundColor: "#FDF7F3",
    borderRadius: "12px",
    padding: "12px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
  },
  darkPillBtn: {
    background: "linear-gradient(135deg, #6E1835 0%, #96244A 100%)",
    color: "#FFF9F5",
    border: "none",
    borderRadius: "999px",
    padding: "11px 20px",
    fontSize: "11px",
    letterSpacing: "0.16em",
    textTransform: "uppercase",
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  lightPillBtn: {
    backgroundColor: "#FFFDFB",
    color: "#6E1835",
    border: "1px solid #E2C8BC",
    borderRadius: "999px",
    padding: "10px 16px",
    fontSize: "11px",
    letterSpacing: "0.15em",
    textTransform: "uppercase",
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  footer: {
    backgroundColor: "#F6E7E0",
    borderTop: "2px solid #D4A359",
    padding: "24px 16px",
    textAlign: "center",
    width: "100%",
    boxSizing: "border-box",
  },
};

export default function App() {
  const [products, setProducts] = useState(() => {
    try {
      const raw = localStorage.getItem(CACHE_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [shuffledProducts, setShuffledProducts] = useState(() => {
    try {
      const raw = localStorage.getItem(CACHE_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? shuffleArray(parsed) : [];
    } catch {
      return [];
    }
  });

  const [view, setView] = useState("boutique");
  const [search, setSearch] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [selectedPiece, setSelectedPiece] = useState(null);

  const [favorites, setFavorites] = useState(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isUnlocked, setIsUnlocked] = useState(false);

  const [collectionFilter, setCollectionFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [lastEditedId, setLastEditedId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState("");

  const editFormRef = useRef(null);
  const rowRefs = useRef({});
  const hasShuffledInitially = useRef(shuffledProducts.length > 0);

  useEffect(() => {
    const titleText = "Crystalline Aura — Curated Fashion & Jewellery";
    const descText =
      "Discover Crystalline Aura: curated outfits, bottoms, jewellery, bags, and footwear.";
    document.title = titleText;

    const ensureMeta = (attrName, attrValue, content) => {
      let tag = document.querySelector(`meta[${attrName}="${attrValue}"]`);
      if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute(attrName, attrValue);
        document.head.appendChild(tag);
      }
      tag.setAttribute("content", content);
    };

    ensureMeta("name", "description", descText);
    ensureMeta(
      "name",
      "keywords",
      "crystallineaura, crystalline aura, fashion, jewellery, outfits, accessories"
    );
    ensureMeta("property", "og:title", titleText);
    ensureMeta("property", "og:description", descText);
    ensureMeta("property", "og:type", "website");

    let scriptTag = document.getElementById("ca-jsonld");
    if (!scriptTag) {
      scriptTag = document.createElement("script");
      scriptTag.id = "ca-jsonld";
      scriptTag.type = "application/ld+json";
      document.head.appendChild(scriptTag);
    }
    scriptTag.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Crystalline Aura",
      alternateName: ["crystallineaura", "CrystallineAura"],
      description: descText,
      url: window.location.origin,
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // ignore storage errors
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(products));
    } catch {
      // ignore storage errors
    }
  }, [products]);

  useEffect(() => {
    const q = query(collection(db, PRODUCTS_COLLECTION), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setProducts(list);

        setShuffledProducts((prev) => {
          if (!hasShuffledInitially.current || prev.length === 0) {
            hasShuffledInitially.current = true;
            return shuffleArray(list);
          }
          const byId = new Map(list.map((item) => [item.id, item]));
          const existingIds = new Set(prev.map((item) => item.id));
          const updatedExisting = prev
            .filter((item) => byId.has(item.id))
            .map((item) => byId.get(item.id));
          const brandNew = list.filter((item) => !existingIds.has(item.id));
          return [...shuffleArray(brandNew), ...updatedExisting];
        });
      },
      () => {
        showBanner("Unable to sync products right now.");
      }
    );
    return () => unsub();
  }, []);

  function scrollToElement(el, offset = 24) {
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }

  function returnToRow(itemId) {
    if (!itemId) return;
    setLastEditedId(itemId);
    setTimeout(() => {
      const targetRow = rowRefs.current[itemId];
      if (targetRow) {
        scrollToElement(targetRow, 90);
      }
    }, 80);
    setTimeout(() => {
      setLastEditedId((prev) => (prev === itemId ? null : prev));
    }, 2000);
  }

  function showBanner(text) {
    setBanner(text);
    setTimeout(() => {
      setBanner((prev) => (prev === text ? "" : prev));
    }, 3400);
  }

  function handleAtelierTrigger() {
    if (isUnlocked) {
      setView("atelier");
      return;
    }
    setLoginError("");
    setView("login");
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    const cleanEmail = loginEmail.trim().toLowerCase();
    const cleanPassword = loginPassword;

    if (cleanEmail !== ATELIER_EMAIL.toLowerCase() || cleanPassword !== ATELIER_PASSWORD) {
      setLoginError("Invalid email or password.");
      return;
    }

    setLoginError("");
    setIsUnlocked(true);
    setLoginPassword("");
    setView("atelier");
    showBanner("Welcome to the Atelier");
  }

  function toggleFavorite(id, e) {
    if (e) e.stopPropagation();
    if (!id) return;
    setFavorites((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((item) => item !== id) : [...prev, id];
      showBanner(exists ? "Removed from saved" : "Saved to your favorites");
      return next;
    });
  }

  async function handleCopyItemLink(item) {
    const href = normalizeUrl(item.productUrl);
    if (!href) return;
    try {
      await navigator.clipboard.writeText(href);
      showBanner("Affiliate link copied");
    } catch {
      showBanner("Could not copy link");
    }
  }

  function handleAutoTags() {
    const suggested = suggestDetailsFromTitle(form.title);
    if (!suggested) {
      showBanner("Type a product title first");
      return;
    }
    setForm((prev) => ({
      ...prev,
      details: prev.details.trim() ? `${prev.details.trim()}\n${suggested}` : suggested,
    }));
    showBanner("Smart tags added");
  }

  function handleOpenAdd() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
    setShowForm(true);
    setTimeout(() => {
      scrollToElement(editFormRef.current, 24);
    }, 50);
  }

  function handleOpenEdit(item) {
    setEditingId(item.id);
    setForm({
      title: item.title || "",
      details: item.details || "",
      imageUrl: item.imageUrl || "",
      productUrl: item.productUrl || "",
    });
    setFormError("");
    setShowForm(true);
    setTimeout(() => {
      scrollToElement(editFormRef.current, 24);
    }, 50);
  }

  async function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPhoto(true);
    try {
      const compressed = await compressImageFile(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
      showBanner("Photo attached from device");
    } catch (err) {
      showBanner(err.message || "Could not process image.");
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    if (saving || uploadingPhoto) return;

    setFormError("");

    if (!form.title.trim()) {
      setFormError("Please enter a product title.");
      return;
    }

    const normalizedUrl = normalizeUrl(form.productUrl);
    const linkKey = canonicalLinkKey(normalizedUrl);

    if (linkKey) {
      const duplicate = products.find(
        (p) => p.id !== editingId && canonicalLinkKey(p.productUrl) === linkKey
      );
      if (duplicate) {
        const msg = `This link was already uploaded before (${duplicate.title}).`;
        setFormError(msg);
        showBanner(msg);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        details: form.details.trim(),
        imageUrl: form.imageUrl.trim(),
        productUrl: normalizedUrl,
      };

      if (editingId) {
        const targetId = editingId;
        await updateDoc(doc(db, PRODUCTS_COLLECTION, targetId), payload);
        showBanner("Product updated");
        setForm(emptyForm);
        setEditingId(null);
        setShowForm(false);
        returnToRow(targetId);
      } else {
        await addDoc(collection(db, PRODUCTS_COLLECTION), {
          ...payload,
          createdAt: Date.now(),
        });
        showBanner("Product published to collection");
        setForm(emptyForm);
        setEditingId(null);
        setShowForm(false);
      }
    } catch {
      setFormError("Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(item) {
    const confirmed = window.confirm(
      `Do you really want to delete "${item.title || "this product"}"?`
    );
    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, PRODUCTS_COLLECTION, item.id));
      showBanner("Product deleted");
    } catch {
      showBanner("Could not delete product.");
    }
  }

  const boutiqueProducts = shuffledProducts.filter((item) => {
    if (onlySaved && !favorites.includes(item.id)) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return (
      (item.title || "").toLowerCase().includes(term) ||
      (item.details || "").toLowerCase().includes(term) ||
      (item.productUrl || "").toLowerCase().includes(term)
    );
  });

  const atelierProducts = products.filter((item) => {
    const term = collectionFilter.trim().toLowerCase();
    if (!term) return true;
    return (
      (item.title || "").toLowerCase().includes(term) ||
      (item.details || "").toLowerCase().includes(term) ||
      (item.productUrl || "").toLowerCase().includes(term)
    );
  });

  return (
    <div style={css.page}>
      <style>{`
        .ca-grid {
          --ca-cols: repeat(2, minmax(0, 1fr));
          --ca-gap: 12px;
          --ca-card-pad: 8px;
          --ca-title-size: 13.5px;
        }
        @media (min-width: 640px) {
          .ca-grid {
            --ca-cols: repeat(3, minmax(0, 1fr));
            --ca-gap: 16px;
            --ca-card-pad: 11px;
            --ca-title-size: 15px;
          }
        }
        @media (min-width: 1024px) {
          .ca-grid {
            --ca-cols: repeat(4, minmax(0, 1fr));
            --ca-gap: 18px;
            --ca-card-pad: 12px;
            --ca-title-size: 15.5px;
          }
        }
      `}</style>

      {banner && (
        <div
          style={{
            position: "fixed",
            top: "14px",
            left: "50%",
            transform: "translateX(-50%)",
            backgroundColor: "#5A122A",
            color: "#FFF9F5",
            border: "1px solid #E5B869",
            padding: "10px 18px",
            borderRadius: "999px",
            fontSize: "13px",
            zIndex: 70,
            maxWidth: "90vw",
            textAlign: "center",
            boxShadow: "0 8px 24px rgba(0,0,0,0.22)",
            ...css.sans,
          }}
        >
          ✦ {banner}
        </div>
      )}

      {selectedPiece && (
        <div style={css.modalBackdrop} onClick={() => setSelectedPiece(null)}>
          <div style={css.modalCard} onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <span
                style={{
                  fontSize: "10px",
                  letterSpacing: "0.2em",
                  color: "#7C1D3E",
                  textTransform: "uppercase",
                  fontWeight: 600,
                  ...css.sans,
                }}
              >
                ✦ LOOKBOOK SPOTLIGHT
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  aria-label="Save favorite"
                  onClick={(e) => toggleFavorite(selectedPiece.id, e)}
                  style={css.heartBtn}
                >
                  {favorites.includes(selectedPiece.id) ? "♥" : "♡"}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPiece(null)}
                  style={{
                    background: "#F4E4DC",
                    border: "1px solid #D4A359",
                    borderRadius: "999px",
                    width: "30px",
                    height: "30px",
                    color: "#5A122A",
                    cursor: "pointer",
                    fontWeight: 700,
                  }}
                >
                  ✕
                </button>
              </div>
            </div>

            {selectedPiece.imageUrl && (
              <div
                style={{
                  borderRadius: "16px",
                  overflow: "hidden",
                  backgroundColor: "#F8ECE7",
                  border: "1px solid #EAD6CE",
                  marginBottom: "14px",
                  maxHeight: "420px",
                }}
              >
                <img
                  src={selectedPiece.imageUrl}
                  alt={selectedPiece.title}
                  style={{
                    width: "100%",
                    height: "100%",
                    maxHeight: "420px",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              </div>
            )}

            <h2 style={{ margin: "0 0 8px", fontSize: "20px", fontWeight: 500, color: "#2A0D18" }}>
              {selectedPiece.title}
            </h2>

            {selectedPiece.details && (
              <p style={{ ...css.productDetails, marginBottom: "16px" }}>{selectedPiece.details}</p>
            )}

            {normalizeUrl(selectedPiece.productUrl) && (
              <a
                href={normalizeUrl(selectedPiece.productUrl)}
                target="_blank"
                rel="noreferrer"
                style={{ ...css.buyBtn, width: "100%", padding: "12px 18px" }}
              >
                <span>SHOP THIS PIECE</span>
                <span>✦</span>
              </a>
            )}
          </div>
        </div>
      )}

      {view === "boutique" && (
        <>
          <header style={css.header}>
            <div style={css.headerInner}>
              <div style={css.brandRow}>
                <div style={css.brandLeft}>
                  <HexEmblem size={40} />
                  <div>
                    <h1 style={css.brandTitle}>CRYSTALLINE AURA</h1>
                  </div>
                </div>

                <button
                  type="button"
                  style={css.stealthAtelierBtn}
                  onClick={handleAtelierTrigger}
                >
                  atelier
                </button>
              </div>

              <div style={css.searchBarBox}>
                <span style={{ color: "#8E2245", fontSize: "15px" }}>⌕</span>
                <input
                  type="text"
                  placeholder="Search anything—dresses, jewellery, bags, keywords..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  style={css.searchInput}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#7C1D3E",
                      cursor: "pointer",
                      fontSize: "12px",
                      fontWeight: 600,
                      ...css.sans,
                    }}
                  >
                    Clear
                  </button>
                )}
                <span style={css.countText}>
                  {`${boutiqueProducts.length} ${boutiqueProducts.length === 1 ? "find" : "finds"}`}
                </span>
              </div>
            </div>
          </header>

          <div style={css.ribbon}>
            <span>You are already radiant—fashion is just the joy of playing with it.</span>
          </div>

          <main style={css.main}>
            {products.length > 0 && (
              <div style={css.toolbarRow}>
                <button
                  type="button"
                  onClick={() => setOnlySaved((prev) => !prev)}
                  style={{
                    ...css.peekBtn,
                    ...(onlySaved
                      ? {
                          backgroundColor: "#6E1835",
                          color: "#FFF9F5",
                          borderColor: "#D4A359",
                        }
                      : {}),
                  }}
                >
                  {onlySaved ? `♥ Saved (${favorites.length})` : `♡ Saved (${favorites.length})`}
                </button>
              </div>
            )}

            {boutiqueProducts.length === 0 ? (
              <div style={{ ...css.card, textAlign: "center", padding: "36px 20px" }}>
                <p style={{ margin: 0, color: "#5C3A47", fontSize: "15px" }}>
                  {onlySaved
                    ? "No saved pieces yet—tap ♡ on any find to keep it here."
                    : "No matching pieces found."}
                </p>
              </div>
            ) : (
              <div className="ca-grid" style={css.productGrid}>
                {boutiqueProducts.map((item) => {
                  const href = normalizeUrl(item.productUrl);
                  const isHovered = hoveredId === item.id;
                  const isFav = favorites.includes(item.id);
                  return (
                    <article
                      key={item.id}
                      onMouseEnter={() => setHoveredId(item.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      style={{
                        ...css.productCard,
                        ...(isHovered ? css.productCardHover : {}),
                      }}
                    >
                      <div style={css.photoFrame} onClick={() => setSelectedPiece(item)}>
                        <button
                          type="button"
                          aria-label="Save favorite"
                          onClick={(e) => toggleFavorite(item.id, e)}
                          style={css.cardHeartOverlay}
                        >
                          {isFav ? "♥" : "♡"}
                        </button>
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            style={{
                              ...css.productImg,
                              transform: isHovered ? "scale(1.04)" : "scale(1)",
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: "100%",
                              height: "100%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: "#7C1D3E",
                              fontSize: "12px",
                              ...css.sans,
                            }}
                          >
                            No image provided
                          </div>
                        )}
                        <span style={css.quickLookPill}>Quick Look</span>
                      </div>

                      <h2 style={css.productTitle} onClick={() => setSelectedPiece(item)}>
                        {item.title}
                      </h2>

                      {item.details && <p style={css.productDetails}>{item.details}</p>}

                      <div style={css.cardActionsRow}>
                        {href && (
                          <a href={href} target="_blank" rel="noreferrer" style={css.buyBtn}>
                            <span>VIEW PIECE</span>
                            <span>✦</span>
                          </a>
                        )}
                        <button
                          type="button"
                          style={css.peekBtn}
                          onClick={() => setSelectedPiece(item)}
                        >
                          Details
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>

          <footer style={css.footer}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: "8px" }}>
              <HexEmblem size={26} />
            </div>
            <div
              style={{
                fontSize: "12px",
                letterSpacing: "0.22em",
                color: "#5A122A",
                marginBottom: "6px",
                textTransform: "uppercase",
                fontWeight: 600,
              }}
            >
              CRYSTALLINE AURA
            </div>
            <p
              style={{
                margin: "0 auto 12px",
                maxWidth: "460px",
                fontSize: "12px",
                lineHeight: 1.6,
                color: "#5C3A47",
                ...css.sans,
              }}
            >
              Curated pieces &amp; affiliate selections. May earn from qualifying purchases.
            </p>
            <div
              style={{
                fontSize: "10px",
                letterSpacing: "0.2em",
                color: "#8E5A6C",
                textTransform: "uppercase",
                ...css.sans,
              }}
            >
              © 2026 CRYSTALLINE AURA
            </div>
          </footer>
        </>
      )}

      {view === "login" && (
        <>
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderBottom: "1px solid #EAD6CE",
              padding: "14px 16px",
            }}
          >
            <div style={{ maxWidth: "480px", margin: "0 auto" }}>
              <button
                type="button"
                onClick={() => {
                  setLoginError("");
                  setView("boutique");
                }}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "#7C1D3E",
                  fontSize: "11px",
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  cursor: "pointer",
                  ...css.sans,
                }}
              >
                ← BACK TO BOUTIQUE
              </button>
            </div>
          </div>

          <main style={{ ...css.main, maxWidth: "480px", paddingTop: "36px" }}>
            <div style={{ textAlign: "center", marginBottom: "22px" }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: "14px" }}>
                <HexEmblem size={46} />
              </div>
              <h2 style={{ margin: "0 0 6px", fontSize: "28px", fontWeight: 400 }}>
                The Atelier
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: "10px",
                  letterSpacing: "0.24em",
                  color: "#7C1D3E",
                  textTransform: "uppercase",
                  ...css.sans,
                }}
              >
                PRIVATE MANAGEMENT ACCESS
              </p>
            </div>

            <form onSubmit={handleLoginSubmit} style={css.card}>
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={css.fieldGroup}>
                  <label style={css.label}>EMAIL</label>
                  <input
                    type="text"
                    autoComplete="username"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                    style={css.input}
                  />
                </div>

                <div style={css.fieldGroup}>
                  <label style={css.label}>PASSWORD</label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    style={css.input}
                  />
                </div>

                {loginError && (
                  <div
                    style={{
                      backgroundColor: "#FDF0F2",
                      border: "1px solid #D9778A",
                      color: "#8E1B37",
                      borderRadius: "10px",
                      padding: "10px 12px",
                      fontSize: "13px",
                      ...css.sans,
                    }}
                  >
                    {loginError}
                  </div>
                )}

                <button
                  type="submit"
                  style={{ ...css.darkPillBtn, width: "100%", padding: "14px 20px" }}
                >
                  ENTER THE ATELIER
                </button>
              </div>
            </form>
          </main>
        </>
      )}

      {view === "atelier" && (
        <>
          <header style={css.header}>
            <div
              style={{
                ...css.headerInner,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                <HexEmblem size={34} />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: "13px",
                      letterSpacing: "0.2em",
                      textTransform: "uppercase",
                      color: "#FFF9F5",
                    }}
                  >
                    ATELIER MANAGER
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button type="button" style={css.lightPillBtn} onClick={() => setView("boutique")}>
                  Boutique
                </button>
                <button
                  type="button"
                  style={css.lightPillBtn}
                  onClick={() => {
                    setIsUnlocked(false);
                    setLoginEmail("");
                    setLoginPassword("");
                    setShowForm(false);
                    setEditingId(null);
                    setView("boutique");
                  }}
                >
                  Lock
                </button>
              </div>
            </div>
          </header>

          <main style={css.main}>
            <div
              style={{
                ...css.card,
                padding: "14px 18px",
                marginBottom: "18px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <span style={{ ...css.label, fontSize: "11px" }}>TOTAL ITEMS IN COLLECTION</span>
              <span style={{ fontSize: "22px", color: "#5A122A" }}>{products.length}</span>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "14px",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "24px", fontWeight: 400 }}>Collection</h2>
              <button type="button" style={css.darkPillBtn} onClick={handleOpenAdd}>
                + ADD PRODUCT
              </button>
            </div>

            {showForm && (
              <form
                ref={editFormRef}
                onSubmit={handleSaveProduct}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") {
                    e.preventDefault();
                  }
                }}
                style={{
                  ...css.card,
                  marginBottom: "18px",
                  border: "1.5px solid #D4A359",
                }}
              >
                <h3 style={{ margin: "0 0 14px", fontSize: "18px", fontWeight: 500 }}>
                  {editingId ? "Edit Product" : "Add New Product"}
                </h3>

                <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}>
                  <div style={css.fieldGroup}>
                    <label style={css.label}>PRODUCT TITLE &amp; BRAND</label>
                    <input
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                      style={css.input}
                    />
                  </div>

                  <div style={css.fieldGroup}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        flexWrap: "wrap",
                      }}
                    >
                      <label style={css.label}>DETAILS / SIZING / TAGS</label>
                      <button type="button" style={css.peekBtn} onClick={handleAutoTags}>
                        ✦ Auto-Suggest Tags
                      </button>
                    </div>
                    <textarea
                      value={form.details}
                      onChange={(e) => setForm((prev) => ({ ...prev, details: e.target.value }))}
                      style={css.textarea}
                    />
                  </div>

                  <div style={css.uploadZone}>
                    <label style={css.label}>UPLOAD PHOTO FROM DEVICE</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileSelect}
                      style={{
                        width: "100%",
                        maxWidth: "100%",
                        minWidth: 0,
                        fontSize: "13px",
                        boxSizing: "border-box",
                        ...css.sans,
                      }}
                    />
                    {uploadingPhoto && (
                      <div style={{ fontSize: "12px", color: "#7C1D3E", ...css.sans }}>
                        Compressing photo...
                      </div>
                    )}
                    {form.imageUrl && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "12px",
                          flexWrap: "wrap",
                          marginTop: "4px",
                        }}
                      >
                        <img
                          src={form.imageUrl}
                          alt="Preview"
                          style={{
                            width: "76px",
                            height: "76px",
                            borderRadius: "10px",
                            objectFit: "cover",
                            border: "1px solid #E2C8BC",
                          }}
                        />
                        <button
                          type="button"
                          style={css.lightPillBtn}
                          onClick={() => setForm((prev) => ({ ...prev, imageUrl: "" }))}
                        >
                          Remove Photo
                        </button>
                      </div>
                    )}
                  </div>

                  <div style={css.fieldGroup}>
                    <label style={css.label}>IMAGE URL (OPTIONAL)</label>
                    <input
                      type="text"
                      value={form.imageUrl}
                      onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                      style={css.input}
                    />
                  </div>

                  <div style={css.fieldGroup}>
                    <label style={css.label}>PRODUCT / AFFILIATE LINK (OPTIONAL)</label>
                    <input
                      type="text"
                      value={form.productUrl}
                      onChange={(e) => setForm((prev) => ({ ...prev, productUrl: e.target.value }))}
                      style={css.input}
                    />
                  </div>

                  {formError && (
                    <div
                      style={{
                        backgroundColor: "#FDF0F2",
                        border: "1px solid #D9778A",
                        color: "#8E1B37",
                        borderRadius: "10px",
                        padding: "10px 12px",
                        fontSize: "13px",
                        ...css.sans,
                      }}
                    >
                      {formError}
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "flex-end",
                      gap: "10px",
                      flexWrap: "wrap",
                      marginTop: "4px",
                    }}
                  >
                    <button
                      type="button"
                      style={css.lightPillBtn}
                      onClick={() => {
                        const targetId = editingId;
                        setShowForm(false);
                        setEditingId(null);
                        setForm(emptyForm);
                        setFormError("");
                        if (targetId) returnToRow(targetId);
                      }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      style={css.darkPillBtn}
                      disabled={saving || uploadingPhoto}
                    >
                      {saving ? "Saving..." : editingId ? "Save Changes" : "Save Product"}
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div style={{ marginBottom: "14px", width: "100%" }}>
              <input
                type="text"
                placeholder="Filter your collection..."
                value={collectionFilter}
                onChange={(e) => setCollectionFilter(e.target.value)}
                style={css.input}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {atelierProducts.map((item) => {
                const href = normalizeUrl(item.productUrl);
                const isHighlighted = lastEditedId === item.id;
                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      rowRefs.current[item.id] = el;
                    }}
                    style={{
                      ...css.card,
                      padding: "14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      ...(isHighlighted
                        ? {
                            borderColor: "#D4A359",
                            backgroundColor: "#FDF5F0",
                          }
                        : {}),
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "10px",
                          backgroundColor: "#F8ECE7",
                          overflow: "hidden",
                          flexShrink: 0,
                        }}
                      >
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                          />
                        ) : null}
                      </div>

                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            fontSize: "15px",
                            color: "#2A0D18",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {item.title}
                        </div>
                        {href && (
                          <a
                            href={href}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: "inline-block",
                              marginTop: "4px",
                              fontSize: "12px",
                              color: "#7C1D3E",
                              textDecoration: "underline",
                              maxWidth: "100%",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              ...css.sans,
                            }}
                          >
                            {href}
                          </a>
                        )}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexShrink: 0, flexWrap: "wrap" }}>
                      {href && (
                        <button
                          type="button"
                          onClick={() => handleCopyItemLink(item)}
                          style={{
                            height: "36px",
                            padding: "0 12px",
                            borderRadius: "999px",
                            border: "1px solid #E2C8BC",
                            backgroundColor: "#FDF5F0",
                            color: "#6E1835",
                            fontSize: "11px",
                            letterSpacing: "0.1em",
                            textTransform: "uppercase",
                            cursor: "pointer",
                            ...css.sans,
                          }}
                        >
                          Copy Link
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label="Edit product"
                        onClick={() => handleOpenEdit(item)}
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "999px",
                          border: "1px solid #E2C8BC",
                          backgroundColor: "#FFFDFB",
                          color: "#7C1D3E",
                          cursor: "pointer",
                        }}
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        aria-label="Delete product"
                        onClick={() => handleDeleteProduct(item)}
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "999px",
                          border: "1px solid #E2C8BC",
                          backgroundColor: "#FFFDFB",
                          color: "#5C3A47",
                          cursor: "pointer",
                        }}
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </main>
        </>
      )}
    </div>
  );
}
