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

const VIBES = [
  { id: "any", label: "Any Vibe" },
  { id: "festive", label: "Festive & Ethnic" },
  { id: "brunch", label: "Brunch & Day" },
  { id: "evening", label: "Evening & Party" },
  { id: "everyday", label: "Everyday Chic" },
];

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

const DRESS_OR_TOP_KEYWORDS = [
  "dress",
  "kaftan",
  "kurta",
  "kurti",
  "gown",
  "top",
  "tops",
  "tunic",
  "shirt",
  "blouse",
  "saree",
  "lehenga",
  "jumpsuit",
  "co-ord",
  "coord",
  "suit",
  "maxi",
  "midi",
  "anarkali",
  "tee",
  "t-shirt",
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

const VIBE_KEYWORDS = {
  festive: [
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
  brunch: [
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
  evening: [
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
  everyday: [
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
};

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

function getSlotCategory(item) {
  const title = (item.title || "").toLowerCase();
  const details = (item.details || "").toLowerCase();
  const text = `${title} ${details}`;

  if (JEWELLERY_KEYWORDS.some((kw) => text.includes(kw))) {
    return "jewellery";
  }
  if (BOTTOM_KEYWORDS.some((kw) => text.includes(kw))) {
    return "bottom";
  }
  if (BAG_KEYWORDS.some((kw) => text.includes(kw))) {
    return "bag";
  }
  if (FOOTWEAR_KEYWORDS.some((kw) => text.includes(kw))) {
    return "footwear";
  }
  if (EXTRA_ACCESSORY_KEYWORDS.some((kw) => text.includes(kw))) {
    return "extra";
  }
  if (DRESS_OR_TOP_KEYWORDS.some((kw) => text.includes(kw))) {
    return "dress_top";
  }
  return "dress_top";
}

const SLOT_LABELS = {
  dress_top: "The Outfit",
  bottom: "The Bottoms",
  jewellery: "The Jewellery",
  bag: "The Bag",
  footwear: "The Footwear",
  extra: "The Finishing Touch",
};

function matchesVibe(item, vibeId) {
  if (!vibeId || vibeId === "any") return true;
  const text = `${item.title || ""} ${item.details || ""}`.toLowerCase();
  const list = VIBE_KEYWORDS[vibeId] || [];
  return list.some((kw) => text.includes(kw));
}

function suggestDetailsFromTitle(title) {
  const lower = (title || "").toLowerCase();
  if (!lower.trim()) return "";

  const tags = [];
  const cat = getSlotCategory({ title: lower, details: "" });
  if (cat === "jewellery") tags.push("Jewellery", "Statement Accent");
  else if (cat === "bottom") tags.push("Bottoms", "Versatile Fit");
  else if (cat === "bag") tags.push("Bag", "Carryall");
  else if (cat === "footwear") tags.push("Footwear", "Step Chic");
  else if (cat === "extra") tags.push("Accessory", "Finishing Touch");
  else tags.push("Outfit", "Easy Styling");

  Object.entries(VIBE_KEYWORDS).forEach(([vibeKey, words]) => {
    if (words.some((w) => lower.includes(w))) {
      const label = VIBES.find((v) => v.id === vibeKey)?.label;
      if (label) tags.push(label);
    }
  });

  const uniqueTags = Array.from(new Set(tags)).slice(0, 4);
  return uniqueTags.length ? `Tags: ${uniqueTags.join(" · ")}` : "Curated Piece";
}

function buildStylistNote(slots, vibeId) {
  const vibeLabel = VIBES.find((v) => v.id === vibeId)?.label;
  if (!slots || slots.length === 0) {
    return "Effortless pairing pulled straight from your collection.";
  }

  const names = slots.map((s) => s.item.title);
  let sentence = `Start with ${names[0]}`;
  if (names.length === 2) {
    sentence += ` and pair with ${names[1]}.`;
  } else if (names.length > 2) {
    sentence += `, layer ${names.slice(1, -1).join(", ")}, and finish with ${names[names.length - 1]}.`;
  } else {
    sentence += ".";
  }

  if (vibeId && vibeId !== "any" && vibeLabel) {
    sentence += ` Tuned for ${vibeLabel.toLowerCase()} moments.`;
  }
  return sentence;
}

function pickRandom(list, excludeId = null) {
  if (!list || list.length === 0) return null;
  const filtered =
    list.length > 1 && excludeId ? list.filter((item) => item.id !== excludeId) : list;
  return filtered[Math.floor(Math.random() * filtered.length)];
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
    gap: "
      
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
  const [selectedVibe, setSelectedVibe] = useState("any");
  const [hoveredId, setHoveredId] = useState(null);
  const [selectedPiece, setSelectedPiece] = useState(null);
  const [styledLook, setStyledLook] = useState(null);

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
  const [uploadingPhoto, setUploadingPhoto] = useState(
    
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

    
          <main style={css.main}>
            {styledLook && outfitSlots.length > 0 && (
              <section style={css.outfitStudioCard}>
                <div style={css.outfitStudioHeader}>
                  <div>
                    <div
                      style={{
                        fontSize: "10px",
                        letterSpacing: "0.22em",
                        textTransform: "uppercase",
                        color: "#7C1D3E",
                        fontWeight: 700,
                        ...css.sans,
                      }}
                    >
                      ✦ YOUR CURATED COMPLETE LOOK ({outfitSlots.length} PIECES)
                    </div>
                    <div style={{ fontSize: "15px", color: "#2A0D18", marginTop: "2px" }}>
                      Styled straight from the Crystalline Aura collection
                    </div>
                  </div>

                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      style={css.inspireBtn}
                      onClick={() => handleBuildOutfit()}
                    >
                      ↻ Restyle Look
                    </button>
                    <button type="button" style={css.peekBtn} onClick={handleCopyLook}>
                      Copy Look
                    </button>
                    <button
                      type="button"
                      style={css.peekBtn}
                      onClick={() => setStyledLook(null)}
                    >
                      Close
                    </button>
                  </div>
                </div>

                {styledLook.note && <div style={css.stylistNoteBox}>“{styledLook.note}”</div>}

                <div style={css.outfitSlotsGrid}>
                  {outfitSlots.map(({ role, item }, idx) => {
                    const href = normalizeUrl(item.productUrl);
                    const isFav = favorites.includes(item.id);
                    return (
                      <div key={`${role}-${item.id}-${idx}`} style={css.outfitSlotCard}>
                        <div style={css.slotTopRow}>
                          <span style={css.slotTag}>{role}</span>
                          <button
                            type="button"
                            aria-label="Save favorite"
                            onClick={(e) => toggleFavorite(item.id, e)}
                            style={css.heartBtn}
                          >
                            {isFav ? "♥" : "♡"}
                          </button>
                        </div>

                        <div
                          onClick={() => setSelectedPiece(item)}
                          style={{
                            width: "100%",
                            aspectRatio: "4 / 4.2",
                            borderRadius: "12px",
                            overflow: "hidden",
                            backgroundColor: "#F8ECE7",
                            border: "1px solid #F1DDD4",
                            cursor: "pointer",
                          }}
                        >
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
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
                              No image
                            </div>
                          )}
                        </div>

                        <div
                          onClick={() => setSelectedPiece(item)}
                          style={{
                            fontSize: "14px",
                            color: "#2A0D18",
                            lineHeight: 1.35,
                            cursor: "pointer",
                          }}
                        >
                          {item.title}
                        </div>

                        {href && (
                          <a href={href} target="_blank" rel="noreferrer" style={css.buyBtn}>
                            <span>VIEW PIECE</span>
                            <span>✦</span>
                          </a>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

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

            {boutiqueProducts.length === 0
                            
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
                          
