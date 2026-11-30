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
    padding: "9px 14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    fontSize: "11px",
    letterSpacing: "0.08em",
    fontStyle: "italic",
    fontFamily: "Georgia, 'Times New Roman', serif",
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
    if (!file) return
