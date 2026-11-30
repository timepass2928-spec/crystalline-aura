import React, { useEffect, useState } from "react";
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
const MAX_IMAGE_CHARS = 750000;
const ADMITAD_META_NAME = "mitgo-verification";
const ADMITAD_META_CONTENT = "05435d05-e408-40aa-9873-338d829d0351";

const emptyForm = {
  title: "",
  category: "CLOTHES",
  subLabel: "",
  storeName: "",
  details: "",
  imageUrl: "",
  productUrl: "",
};

const QUICK_TAGS = [
  "Indian Wear",
  "Tops",
  "Pants",
  "Jewellery",
  "Purses",
  "Watches",
  "Sunglasses",
];

function detectStoreLabel(url = "", customStore = "") {
  if (customStore && customStore.trim()) {
    return customStore.trim().toUpperCase();
  }
  const lower = url.toLowerCase();
  if (lower.includes("myntra")) return "MYNTRA";
  if (lower.includes("savana")) return "SAVANA";
  if (lower.includes("amazon") || lower.includes("amzn")) return "AMAZON";
  if (lower.includes("ajio")) return "AJIO";
  if (lower.includes("nykaa")) return "NYKAA";
  if (lower.includes("meesho")) return "MEESHO";
  if (lower.includes("flipkart")) return "FLIPKART";
  if (lower.includes("admitad") || lower.includes("mitgo") || lower.includes("gdeslon")) {
    return "PARTNER STORE";
  }
  return "PARTNER STORE";
}

function normalizeCategory(cat = "") {
  const upper = String(cat).toUpperCase();
  if (upper === "JEWELLERY" || upper === "JEWELRY" || upper === "ACCESSORIES") {
    return "ACCESSORIES";
  }
  return "CLOTHES";
}

function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Please select a valid image file."));
      img.onload = () => {
        const maxSide = 850;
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
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.8;
        let result = canvas.toDataURL("image/jpeg", quality);

        while (result.length > MAX_IMAGE_CHARS && quality > 0.35) {
          quality -= 0.1;
          result = canvas.toDataURL("image/jpeg", quality);
        }

        if (result.length > MAX_IMAGE_CHARS) {
          reject(new Error("Image is still too large after compression. Try a smaller photo."));
          return;
        }

        resolve(result);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function HexEmblem({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <polygon
        points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5"
        stroke="#C59B5F"
        strokeWidth="1.6"
        fill="#FFF5F7"
      />
      <polygon
        points="24,9 36.8,16.5 36.8,31.5 24,39 11.2,31.5 11.2,16.5"
        stroke="#DFBE8D"
        strokeWidth="1.1"
        fill="none"
      />
      <circle cx="24" cy="24" r="5" stroke="#6D1B3B" strokeWidth="1.3" />
      <circle cx="24" cy="24" r="2" fill="#6D1B3B" />
    </svg>
  );
}

const css = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#FDF7F8",
    color: "#23141B",
    fontFamily: "Georgia, 'Times New Roman', serif",
    display: "flex",
    flexDirection: "column",
    width: "100%",
    maxWidth: "100vw",
    overflowX: "hidden",
    boxSizing: "border-box",
  },
  sans: {
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  header: {
    backgroundColor: "#FFFFFF",
    borderBottom: "1px solid #F2DCE3",
    padding: "12px 14px",
    width: "100%",
    boxSizing: "border-box",
    position: "sticky",
    top: 0,
    zIndex: 30,
    boxShadow: "0 4px 18px rgba(109, 27, 59, 0.05)",
  },
  headerInner: {
    maxWidth: "1040px",
    margin: "0 auto",
    width: "100%",
    boxSizing: "border-box",
  },
  topBar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "10px",
    marginBottom: "10px",
  },
  brandRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    minWidth: 0,
  },
  brandTitle: {
    margin: 0,
    fontSize: "15px",
    letterSpacing: "0.18em",
    fontWeight: 600,
    color: "#6D1B3B",
    textTransform: "uppercase",
    whiteSpace: "nowrap",
  },
  brandSub: {
    margin: "2px 0 0",
    fontSize: "9px",
    letterSpacing: "0.22em",
    color: "#9E6B7E",
    textTransform: "uppercase",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  topLoginBtn: {
    backgroundColor: "#6D1B3B",
    color: "#FFF9FA",
    border: "1px solid #6D1B3B",
    borderRadius: "999px",
    padding: "7px 13px",
    fontSize: "10px",
    fontWeight: 600,
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    cursor: "pointer",
    whiteSpace: "nowrap",
    flexShrink: 0,
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  searchBarBox: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    backgroundColor: "#FFF9FA",
    border: "1px solid #EBD0D8",
    borderRadius: "999px",
    padding: "8px 14px",
    marginBottom: "10px",
    width: "100%",
    boxSizing: "border-box",
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    width: "100%",
    border: "none",
    outline: "none",
    backgroundColor: "transparent",
    color: "#23141B",
    fontSize: "13px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  countText: {
    fontSize: "11px",
    color: "#8C5A6E",
    whiteSpace: "nowrap",
    flexShrink: 0,
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  pillRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
    width: "100%",
  },
  pillActive: {
    backgroundColor: "#6D1B3B",
    color: "#FFFFFF",
    border: "1px solid #6D1B3B",
    borderRadius: "999px",
    padding: "6px 14px",
    fontSize: "10px",
    fontWeight: 600,
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  pillIdle: {
    backgroundColor: "#FFF5F7",
    color: "#6D1B3B",
    border: "1px solid #E8C7D1",
    borderRadius: "999px",
    padding: "6px 14px",
    fontSize: "10px",
    fontWeight: 500,
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  ribbon: {
    background: "linear-gradient(90deg, #6D1B3B 0%, #8E244D 50%, #6D1B3B 100%)",
    color: "#FFF4F7",
    padding: "8px 12px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    flexWrap: "wrap",
    fontSize: "9px",
    letterSpacing: "0.18em",
    textTransform: "uppercase",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  quickTagStrip: {
    maxWidth: "1040px",
    width: "100%",
    margin: "12px auto 0",
    padding: "0 14px",
    display: "flex",
    gap: "6px",
    overflowX: "auto",
    boxSizing: "border-box",
  },
  quickTagChip: {
    backgroundColor: "#FFFFFF",
    color: "#5C273C",
    border: "1px solid #EBD2DA",
    borderRadius: "999px",
    padding: "5px 11px",
    fontSize: "11px",
    whiteSpace: "nowrap",
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  main: {
    flex: 1,
    maxWidth: "1040px",
    width: "100%",
    margin: "0 auto",
    padding: "14px 14px 32px",
    boxSizing: "border-box",
  },
  productGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
    width: "100%",
    boxSizing: "border-box",
  },
  productCard: {
    backgroundColor: "#FFFFFF",
    border: "1px solid #F2DCE3",
    borderRadius: "14px",
    padding: "8px",
    minWidth: 0,
    width: "100%",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    boxShadow: "0 4px 14px rgba(109, 27, 59, 0.04)",
  },
  photoFrame: {
    position: "relative",
    backgroundColor: "#F9ECEF",
    borderRadius: "10px",
    overflow: "hidden",
    aspectRatio: "4 / 4.6",
    width: "100%",
    marginBottom: "8px",
    boxSizing: "border-box",
  },
  productImg: {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  },
  catBadge: {
    position: "absolute",
    top: "8px",
    left: "8px",
    backgroundColor: "rgba(109, 27, 59, 0.88)",
    color: "#FFFFFF",
    padding: "3px 8px",
    borderRadius: "999px",
    fontSize: "8px",
    fontWeight: 600,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  productTitle: {
    margin: "0 0 6px",
    fontSize: "13px",
    lineHeight: 1.3,
    fontWeight: 500,
    color: "#23141B",
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
    overflow: "hidden",
  },
  productSub: {
    margin: "0 0 6px",
    fontSize: "10px",
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    color: "#9E6B7E",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  buyBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "4px",
    width: "100%",
    backgroundColor: "#6D1B3B",
    color: "#FFFFFF",
    border: "1px solid #6D1B3B",
    borderRadius: "999px",
    padding: "8px 10px",
    fontSize: "9px",
    fontWeight: 600,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    textDecoration: "none",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
    marginTop: "auto",
  },
  card: {
    backgroundColor: "#FFFFFF",
    border: "1px solid #F0D6DE",
    borderRadius: "18px",
    padding: "18px",
    width: "100%",
    maxWidth: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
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
    color: "#7D485D",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  input: {
    display: "block",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    padding: "11px 13px",
    borderRadius: "12px",
    border: "1px solid #E7CBD3",
    backgroundColor: "#FFFFFF",
    color: "#23141B",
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
    minHeight: "82px",
    padding: "11px 13px",
    borderRadius: "12px",
    border: "1px solid #E7CBD3",
    backgroundColor: "#FFFFFF",
    color: "#23141B",
    fontSize: "14px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    resize: "vertical",
    outline: "none",
    boxSizing: "border-box",
  },
  row2: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
    gap: "12px",
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
  },
  uploadZone: {
    border: "1px dashed #D8A7B8",
    backgroundColor: "#FFF8FA",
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
    backgroundColor: "#6D1B3B",
    color: "#FFFFFF",
    border: "none",
    borderRadius: "999px",
    padding: "11px 18px",
    fontSize: "11px",
    fontWeight: 600,
    letterSpacing: "0.15em",
    textTransform: "uppercase",
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  lightPillBtn: {
    backgroundColor: "#FFF5F7",
    color: "#6D1B3B",
    border: "1px solid #E7CBD3",
    borderRadius: "999px",
    padding: "10px 15px",
    fontSize: "11px",
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    cursor: "pointer",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "10px",
    marginTop: "14px",
    marginBottom: "20px",
    width: "100%",
    boxSizing: "border-box",
  },
  statBox: {
    backgroundColor: "#FFFFFF",
    border: "1px solid #F0D6DE",
    borderRadius: "14px",
    padding: "12px 10px",
    minWidth: 0,
    boxSizing: "border-box",
  },
  footer: {
    backgroundColor: "#FFFFFF",
    borderTop: "1px solid #F2DCE3",
    padding: "24px 14px 18px",
    textAlign: "center",
    width: "100%",
    boxSizing: "border-box",
  },
};

export default function App() {
  const [products, setProducts] = useState([]);
  const [view, setView] = useState("boutique");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userEmail, setUserEmail] = useState("");

  const [collectionFilter, setCollectionFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState("");

  useEffect(() => {
    let meta = document.querySelector(`meta[name="${ADMITAD_META_NAME}"]`);
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", ADMITAD_META_NAME);
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", ADMITAD_META_CONTENT);
  }, []);

  useEffect(() => {
    const q = query(collection(db, PRODUCTS_COLLECTION), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setProducts(list);
      },
      () => {
        showBanner("Unable to sync products right now.");
      }
    );
    return () => unsub();
  }, []);

  function showBanner(text) {
    setBanner(text);
    setTimeout(() => {
      setBanner((prev) => (prev === text ? "" : prev));
    }, 3200);
  }

  function handleLogin(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setUserEmail(email.trim());
    setView("atelier");
    showBanner("Welcome back to the atelier");
  }

  function handleOpenAdd() {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  }

  function handleOpenEdit(item) {
    setEditingId(item.id);
    setForm({
      title: item.title || "",
      category: normalizeCategory(item.category),
      subLabel: item.subLabel || "",
      storeName: item.storeName || "",
      details: item.details || "",
      imageUrl: item.imageUrl || "",
      productUrl: item.productUrl || "",
    });
    setShowForm(true);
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
    if (!form.title.trim()) {
      showBanner("Please enter a product title.");
      return;
    }
    if (uploadingPhoto) {
      showBanner("Please wait for the photo upload to finish.");
      return;
    }

    setSaving(true);
    try {
      const normalizedCat = normalizeCategory(form.category);
      const payload = {
        title: form.title.trim(),
        category: normalizedCat,
        subLabel: form.subLabel.trim(),
        storeName: form.storeName.trim(),
        details: form.details.trim(),
        imageUrl: form.imageUrl.trim(),
        productUrl: form.productUrl.trim(),
      };

      if (editingId) {
        await updateDoc(doc(db, PRODUCTS_COLLECTION, editingId), payload);
        showBanner("Product updated");
      } else {
        await addDoc(collection(db, PRODUCTS_COLLECTION), {
          ...payload,
          createdAt: Date.now(),
        });
        showBanner("Product added to collection");
      }

      setForm(emptyForm);
      setEditingId(null);
      setShowForm(false);
    } catch {
      showBanner("Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct(id) {
    try {
      await deleteDoc(doc(db, PRODUCTS_COLLECTION, id));
      showBanner("Product removed");
    } catch {
      showBanner("Could not remove product.");
    }
  }

  const boutiqueProducts = products.filter((item) => {
    const itemCat = normalizeCategory(item.category);
    const matchesCat = category === "ALL" || itemCat === category;
    const term = search.trim().toLowerCase();
    const matchesSearch =
      !term ||
      (item.title || "").toLowerCase().includes(term) ||
      (item.subLabel || "").toLowerCase().includes(term) ||
      (item.storeName || "").toLowerCase().includes(term) ||
      (item.details || "").toLowerCase().includes(term) ||
      itemCat.toLowerCase().includes(term);
    return matchesCat && matchesSearch;
  });

  const atelierProducts = products.filter((item) => {
    const term = collectionFilter.trim().toLowerCase();
    if (!term) return true;
    return (
      (item.title || "").toLowerCase().includes(term) ||
      (item.subLabel || "").toLowerCase().includes(term) ||
      (item.storeName || "").toLowerCase().includes(term) ||
      normalizeCategory(item.category).toLowerCase().includes(term)
    );
  });

  const clothesCount = products.filter((p) => normalizeCategory(p.category) === "CLOTHES").length;
  const accessoriesCount = products.filter(
    (p) => normalizeCategory(p.category) === "ACCESSORIES"
  ).length;

  return (
    <div style={css.page}>
      {banner && (
        <div
          style={{
            position: "fixed",
            top: "14px",
            left: "50%",
            transform: "translateX(-50%)",
            backgroundColor: "#6D1B3B",
            color: "#FFF9FA",
            padding: "10px 18px",
            borderRadius: "999px",
            fontSize: "12px",
            zIndex: 60,
            maxWidth: "90vw",
            textAlign: "center",
            boxShadow: "0 8px 24px rgba(109, 27, 59, 0.25)",
            ...css.sans,
          }}
        >
          ✓ {banner}
        </div>
      )}

      {view === "boutique" && (
        <>
          <header style={css.header}>
            <div style={css.headerInner}>
              <div style={css.topBar}>
                <div style={css.brandRow}>
                  <HexEmblem size={32} />
                  <div>
                    <h1 style={css.brandTitle}>CRYSTALLINE AURA</h1>
                    <p style={css.brandSub}>CURATED ATELIER</p>
                  </div>
                </div>

                <button
                  type="button"
                  style={css.topLoginBtn}
                  onClick={() => setView(userEmail ? "atelier" : "login")}
                >
                  {userEmail ? "ATELIER" : "ATELIER LOGIN"}
                </button>
              </div>

              <div style={css.searchBarBox}>
                <span style={{ color: "#9E6B7E", fontSize: "14px" }}>⌕</span>
                <input
                  type="text"
                  placeholder="Search Indian clothes, tops, pants, purses, watches..."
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
                      color: "#9E6B7E",
                      cursor: "pointer",
                      fontSize: "12px",
                      padding: "0 2px",
                    }}
                    aria-label="Clear search"
                  >
                    ✕
                  </button>
                )}
                <span style={css.countText}>{boutiqueProducts.length} finds</span>
              </div>

              <div style={css.pillRow}>
                {["ALL", "CLOTHES", "ACCESSORIES"].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    style={category === tab ? css.pillActive : css.pillIdle}
                    onClick={() => setCategory(tab)}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </header>

          <div style={css.ribbon}>
            <span>INDIAN &amp; WESTERN WEAR</span>
            <span>◆</span>
            <span>JEWELLERY, PURSES &amp; WATCHES</span>
            <span>◆</span>
            <span>SUNGLASSES</span>
          </div>

          <div style={css.quickTagStrip}>
            {QUICK_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                style={css.quickTagChip}
                onClick={() => setSearch(search.toLowerCase() === tag.toLowerCase() ? "" : tag)}
              >
                {tag}
              </button>
            ))}
          </div>

          <main style={css.main}>
            {boutiqueProducts.length === 0 ? (
              <div style={{ ...css.card, textAlign: "center", padding: "32px 18px" }}>
                <p style={{ margin: "0 0 14px", color: "#5C273C", fontSize: "14px" }}>
                  No matching pieces found right now.
                </p>
                <div style={{ display: "flex", gap: "8px", justifyContent: "center", flexWrap: "wrap" }}>
                  {search && (
                    <button
                      type="button"
                      style={css.lightPillBtn}
                      onClick={() => {
                        setSearch("");
                        setCategory("ALL");
                      }}
                    >
                      Reset Filters
                    </button>
                  )}
                  <button
                    type="button"
                    style={css.darkPillBtn}
                    onClick={() => setView(userEmail ? "atelier" : "login")}
                  >
                    Open The Atelier
                  </button>
                </div>
              </div>
            ) : (
              <div style={css.productGrid}>
                {boutiqueProducts.map((item) => {
                  const displayCat = normalizeCategory(item.category);
                  const storeLabel = detectStoreLabel(item.productUrl, item.storeName);
                  return (
                    <article key={item.id} style={css.productCard}>
                      <div>
                        <div style={css.photoFrame}>
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt={item.title} style={css.productImg} />
                          ) : (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "#9E6B7E",
                                fontSize: "11px",
                                ...css.sans,
                              }}
                            >
                              No image provided
                            </div>
                          )}
                          <span style={css.catBadge}>{displayCat}</span>
                        </div>

                        {item.subLabel && <p style={css.productSub}>{item.subLabel}</p>}
                        <h2 style={css.productTitle}>{item.title}</h2>
                      </div>

                      {item.productUrl && (
                        <a
                          href={item.productUrl}
                          target="_blank"
                          rel="noreferrer"
                          style={css.buyBtn}
                        >
                          <span>SHOP ON {storeLabel}</span>
                          <span>↗</span>
                        </a>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </main>

          <footer style={css.footer}>
            <div style={{ display: "flex", justifyContent: "center", marginBottom: "8px" }}>
              <HexEmblem size={24} />
            </div>
            <div
              style={{
                fontSize: "12px",
                letterSpacing: "0.22em",
                color: "#6D1B3B",
                marginBottom: "8px",
                textTransform: "uppercase",
              }}
            >
              CRYSTALLINE AURA
            </div>
            <p
              style={{
                margin: "0 auto 14px",
                maxWidth: "500px",
                fontSize: "11px",
                lineHeight: 1.55,
                color: "#8C5A6E",
                ...css.sans,
              }}
            >
              Affiliate disclosure: Crystalline Aura earns commissions from qualifying purchases
              across partner stores including Amazon, Myntra, Savana, and Admitad programs.
            </p>
            <div
              style={{
                maxWidth: "1040px",
                margin: "0 auto",
                paddingTop: "12px",
                borderTop: "1px solid #F7E6EC",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
                fontSize: "10px",
                letterSpacing: "0.18em",
                color: "#9E6B7E",
                textTransform: "uppercase",
                ...css.sans,
              }}
            >
              <span>© 2026 CRYSTALLINE AURA</span>
              <button
                type="button"
                onClick={() => setView(userEmail ? "atelier" : "login")}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "#6D1B3B",
                  fontWeight: 600,
                  fontSize: "10px",
                  letterSpacing: "0.18em",
                  textTransform: "uppercase",
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                ATELIER LOGIN
              </button>
            </div>
          </footer>
        </>
      )}

      {view === "login" && (
        <>
          <div
            style={{
              backgroundColor: "#FFFFFF",
              borderBottom: "1px solid #F2DCE3",
              padding: "14px 16px",
            }}
          >
            <div style={{ maxWidth: "480px", margin: "0 auto" }}>
              <button
                type="button"
                onClick={() => setView("boutique")}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "#6D1B3B",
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

          <main style={{ ...css.main, maxWidth: "480px", paddingTop: "32px" }}>
            <div style={{ textAlign: "center", marginBottom: "20px" }}>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: "12px" }}>
                <HexEmblem size={42} />
              </div>
              <h2 style={{ margin: "0 0 6px", fontSize: "26px", fontWeight: 400, color: "#6D1B3B" }}>
                The Atelier
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: "10px",
                  letterSpacing: "0.22em",
                  color: "#9E6B7E",
                  textTransform: "uppercase",
                  ...css.sans,
                }}
              >
                PRIVATE MANAGEMENT ACCESS
              </p>
            </div>

            <form onSubmit={handleLogin} style={css.card}>
              <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
                <div style={css.fieldGroup}>
                  <label style={css.label}>EMAIL</label>
                  <input
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    style={css.input}
                  />
                </div>

                <div style={css.fieldGroup}>
                  <label style={css.label}>PASSWORD</label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={css.input}
                  />
                </div>

                <button
                  type="submit"
                  style={{ ...css.darkPillBtn, width: "100%", padding: "13px 20px" }}
                >
                  🔒 ENTER THE ATELIER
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
                gap: "10px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                <HexEmblem size={32} />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      letterSpacing: "0.18em",
                      textTransform: "uppercase",
                      color: "#6D1B3B",
                    }}
                  >
                    ATELIER MANAGER
                  </div>
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#8C5A6E",
                      wordBreak: "break-all",
                      ...css.sans,
                    }}
                  >
                    {userEmail}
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
                    setUserEmail("");
                    setShowForm(false);
                    setEditingId(null);
                    setView("boutique");
                  }}
                >
                  ↪ LOGOUT
                </button>
              </div>
            </div>
          </header>

          <main style={css.main}>
            <div style={css.statsGrid}>
              <div style={css.statBox}>
                <div style={{ fontSize: "22px", color: "#6D1B3B", fontWeight: 600 }}>
                  {products.length}
                </div>
                <div style={{ ...css.label, fontSize: "9px", marginTop: "3px" }}>TOTAL ITEMS</div>
              </div>
              <div style={css.statBox}>
                <div style={{ fontSize: "22px", color: "#6D1B3B", fontWeight: 600 }}>
                  {clothesCount}
                </div>
                <div style={{ ...css.label, fontSize: "9px", marginTop: "3px" }}>CLOTHES</div>
              </div>
              <div style={css.statBox}>
                <div style={{ fontSize: "22px", color: "#6D1B3B", fontWeight: 600 }}>
                  {accessoriesCount}
                </div>
                <div style={{ ...css.label, fontSize: "9px", marginTop: "3px" }}>ACCESSORIES</div>
              </div>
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
              <h2 style={{ margin: 0, fontSize: "22px", fontWeight: 400, color: "#6D1B3B" }}>
                Collection
              </h2>
              <button type="button" style={css.darkPillBtn} onClick={handleOpenAdd}>
                + ADD PRODUCT
              </button>
            </div>

            {showForm && (
              <form onSubmit={handleSaveProduct} style={{ ...css.card, marginBottom: "18px" }}>
                <h3 style={{ margin: "0 0 14px", fontSize: "17px", fontWeight: 600, color: "#6D1B3B" }}>
                  {editingId ? "Edit Product" : "Add New Product"}
                </h3>

                <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}>
                  <div style={css.fieldGroup}>
                    <label style={css.label}>PRODUCT TITLE</label>
                    <input
                      type="text"
                      placeholder="e.g., Embroidered Indian Kurta Set or Polarized Sunglasses"
                      value={form.title}
                      onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                      style={css.input}
                    />
                  </div>

                  <div style={css.row2}>
                    <div style={css.fieldGroup}>
                      <label style={css.label}>CATEGORY</label>
                      <select
                        value={form.category}
                        onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                        style={css.input}
                      >
                        <option value="CLOTHES">CLOTHES</option>
                        <option value="ACCESSORIES">ACCESSORIES</option>
                      </select>
                    </div>

                    <div style={css.fieldGroup}>
                      <label style={css.label}>SUB-LABEL / TAG</label>
                      <input
                        type="text"
                        placeholder="e.g., INDIAN WEAR • TOPS • PURSE"
                        value={form.subLabel}
                        onChange={(e) => setForm((prev) => ({ ...prev, subLabel: e.target.value }))}
                        style={css.input}
                      />
                    </div>
                  </div>

                  <div style={css.row2}>
                    <div style={css.fieldGroup}>
                      <label style={css.label}>AFFILIATE LINK (ANY STORE)</label>
                      <input
                        type="url"
                        placeholder="https://... (Myntra, Savana, Amazon, Admitad)"
                        value={form.productUrl}
                        onChange={(e) => setForm((prev) => ({ ...prev, productUrl: e.target.value }))}
                        style={css.input}
                      />
                    </div>

                    <div style={css.fieldGroup}>
                      <label style={css.label}>STORE NAME (OPTIONAL)</label>
                      <input
                        type="text"
                        placeholder="Auto-detects or type e.g. MYNTRA"
                        value={form.storeName}
                        onChange={(e) => setForm((prev) => ({ ...prev, storeName: e.target.value }))}
                        style={css.input}
                      />
                    </div>
                  </div>

                  <div style={css.fieldGroup}>
                    <label style={css.label}>DETAILS / SIZING / KEYWORDS</label>
                    <textarea
                      placeholder="Add size, fabric, watch/purse/sunglasses style, or extra search words..."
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
                      <div style={{ fontSize: "12px", color: "#6D1B3B", ...css.sans }}>
                        Compressing photo...
                      </div>
                    )}
                    {form.imageUrl && (
                      <img
                        src={form.imageUrl}
                        alt="Preview"
                        style={{
                          width: "84px",
                          height: "96px",
                          objectFit: "cover",
                          borderRadius: "8px",
                          border: "1px solid #E7CBD3",
                        }}
                      />
                    )}
                  </div>

                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", paddingTop: "4px" }}>
                    <button type="submit" style={css.darkPillBtn} disabled={saving || uploadingPhoto}>
                      {saving ? "SAVING..." : editingId ? "SAVE CHANGES" : "PUBLISH ITEM"}
                    </button>
                    <button
                      type="button"
                      style={css.lightPillBtn}
                      onClick={() => {
                        setShowForm(false);
                        setEditingId(null);
                        setForm(emptyForm);
                      }}
                    >
                      CANCEL
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div style={{ marginBottom: "14px" }}>
              <input
                type="text"
                placeholder="Filter saved items in Atelier..."
                value={collectionFilter}
                onChange={(e) => setCollectionFilter(e.target.value)}
                style={css.input}
              />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {atelierProducts.map((item) => {
                const displayCat = normalizeCategory(item.category);
                const storeLabel = detectStoreLabel(item.productUrl, item.storeName);
                return (
                  <div
                    key={item.id}
                    style={{
                      ...css.card,
                      padding: "12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: 1 }}>
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          style={{
                            width: "52px",
                            height: "62px",
                            objectFit: "cover",
                            borderRadius: "8px",
                            flexShrink: 0,
                          }}
                        />
                      ) : null}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: "14px", fontWeight: 500, color: "#23141B" }}>
                          {item.title}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "#8C5A6E",
                            marginTop: "2px",
                            ...css.sans,
                          }}
                        >
                          {displayCat} • {storeLabel}
                          {item.subLabel ? ` • ${item.subLabel}` : ""}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
                      <button type="button" style={css.lightPillBtn} onClick={() => handleOpenEdit(item)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        style={{ ...css.lightPillBtn, color: "#9F1239", borderColor: "#FECDD3" }}
                        onClick={() => handleDeleteProduct(item.id)}
                      >
                        Delete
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
