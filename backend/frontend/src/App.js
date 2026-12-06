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

const emptyForm = {
  title: "",
  details: "",
  imageUrl: "",
  productUrl: "",
};

function normalizeUrl(rawUrl) {
  const trimmed = (rawUrl || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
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

function HexEmblem({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <polygon
        points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5"
        stroke="#B8B2F6"
        strokeWidth="1.6"
        fill="#27315A"
      />
      <polygon
        points="24,9 36.8,16.5 36.8,31.5 24,39 11.2,31.5 11.2,16.5"
        stroke="#8E87E8"
        strokeWidth="1"
        fill="none"
      />
      <circle cx="24" cy="24" r="5" stroke="#E2DFFF" strokeWidth="1.3" />
      <circle cx="24" cy="24" r="2" fill="#E2DFFF" />
    </svg>
  );
}

const css = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#F3F4FA",
    color: "#1B2038",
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
    background: "linear-gradient(135deg, #1A213D 0%, #2C3663 55%, #161C34 100%)",
    borderBottom: "2px solid #8E87E8",
    padding: "18px 16px 20px",
    width: "100%",
    boxSizing: "border-box",
    color: "#F8F9FF",
  },
  headerInner: { maxWidth: "980px", margin: "0 auto", width: "100%", boxSizing: "border-box" },
  brandRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "14px",
  },
  brandLeft: { display: "flex", alignItems: "center", gap: "12px", minWidth: 0 },
  brandTitle: {
    margin: 0,
    fontSize: "18px",
    letterSpacing: "0.22em",
    fontWeight: 500,
    color: "#F8F9FF",
    textTransform: "uppercase",
  },
  stealthAtelierBtn: {
    background: "none",
    border: "none",
    padding: "4px 6px",
    fontSize: "10px",
    letterSpacing: "0.14em",
    textTransform: "uppercase",
    color: "#F8F9FF",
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
    backgroundColor: "#FFFFFF",
    border: "1px solid #C7C5F2",
    borderRadius: "999px",
    padding: "10px 16px",
    width: "100%",
    boxSizing: "border-box",
    boxShadow: "0 6px 20px rgba(14, 19, 38, 0.2)",
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    width: "100%",
    border: "none",
    outline: "none",
    backgroundColor: "transparent",
    color: "#1B2038",
    fontSize: "14px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  countText: {
    fontSize: "12px",
    color: "#384378",
    fontWeight: 600,
    whiteSpace: "nowrap",
    flexShrink: 0,
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  ribbon: {
    backgroundColor: "#E5E7F7",
    borderBottom: "1px solid #C8CCE8",
    padding: "10px 16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    fontSize: "12px",
    letterSpacing: "0.06em",
    color: "#252E54",
    fontStyle: "italic",
    fontFamily: "Georgia, 'Times New Roman', serif",
  },
  main: {
    flex: 1,
    maxWidth: "980px",
    width: "100%",
    margin: "0 auto",
    padding: "22px 16px 40px",
    boxSizing: "border-box",
  },
  productGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
    gap: "20px",
    width: "100%",
    boxSizing: "border-box",
  },
  productCard: {
    backgroundColor: "#FFFFFF",
    border: "1px solid #D9DDF0",
    borderRadius: "18px",
    padding: "12px",
    minWidth: 0,
    width: "100%",
    boxSizing: "border-box",
    boxShadow: "0 6px 18px rgba(26, 33, 61, 0.06)",
  },
  photoFrame: {
    backgroundColor: "#ECEEF8",
    borderRadius: "14px",
    overflow: "hidden",
    aspectRatio: "4 / 4.4",
    width: "100%",
    marginBottom: "12px",
    boxSizing: "border-box",
    border: "1px solid #DCE0F2",
  },
  productImg: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  productTitle: {
    margin: "0 0 8px",
    fontSize: "16px",
    lineHeight: 1.35,
    fontWeight: 500,
    color: "#1B2038",
    wordBreak: "break-word",
  },
  productDetails: {
    margin: "0 0 12px",
    fontSize: "13px",
    lineHeight: 1.5,
    color: "#465075",
    whiteSpace: "pre-line",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  buyBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    background: "linear-gradient(135deg, #232C52 0%, #3E4B85 100%)",
    color: "#F8F9FF",
    border: "1px solid #968FE8",
    borderRadius: "999px",
    padding: "9px 18px",
    fontSize: "11px",
    letterSpacing: "0.16em",
    textTransform: "uppercase",
    textDecoration: "none",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    boxSizing: "border-box",
  },
  card: {
    backgroundColor: "#FFFFFF",
    border: "1px solid #D9DDF0",
    borderRadius: "18px",
    padding: "18px",
    width: "100%",
    maxWidth: "100%",
    boxSizing: "border-box",
    overflow: "hidden",
    boxShadow: "0 6px 18px rgba(26, 33, 61, 0.05)",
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
    color: "#384378",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
  input: {
    display: "block",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    padding: "12px 14px",
    borderRadius: "12px",
    border: "1px solid #C8CEE8",
    backgroundColor: "#FAF affiliate",
    color: "#1B2038",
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
    border: "1px solid #C8CEE8",
    backgroundColor: "#FFFFFF",
    color: "#1B2038",
    fontSize: "14px",
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    resize: "vertical",
    outline: "none",
    boxSizing: "border-box",
  },
  uploadZone: {
    border: "1px dashed #8E87E8",
    backgroundColor: "#F5F6FC",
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
    background: "linear-gradient(135deg, #232C52 0%, #3E4B85 100%)",
    color: "#F8F9FF",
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
    backgroundColor: "#FFFFFF",
    color: "#232C52",
    border: "1px solid #C8CEE8",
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
    backgroundColor: "#E5E7F7",
    borderTop: "2px solid #8E87E8",
    padding: "24px 16px",
    textAlign: "center",
    width: "100%",
    boxSizing: "border-box",
  },
};

export default function App() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("boutique");
  const [search, setSearch] = useState("");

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
    const q = query(collection(db, PRODUCTS_COLLECTION), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setProducts(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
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
    if (saving || uploadingPhoto) return;

    if (!form.title.trim()) {
      showBanner("Please enter a product title.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        details: form.details.trim(),
        imageUrl: form.imageUrl.trim(),
        productUrl: normalizeUrl(form.productUrl),
      };

      if (editingId) {
        await updateDoc(doc(db, PRODUCTS_COLLECTION, editingId), payload);
        showBanner("Product updated");
      } else {
        await addDoc(collection(db, PRODUCTS_COLLECTION), {
          ...payload,
          createdAt: Date.now(),
        });
        showBanner("Product published to collection");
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
      {banner && (
        <div
          style={{
            position: "fixed",
            top: "14px",
            left: "50%",
            transform: "translateX(-50%)",
            backgroundColor: "#1A213D",
            color: "#F8F9FF",
            border: "1px solid #968FE8",
            padding: "10px 18px",
            borderRadius: "999px",
            fontSize: "13px",
            zIndex: 50,
            maxWidth: "90vw",
            textAlign: "center",
            boxShadow: "0 8px 24px rgba(0,0,0,0.22)",
            ...css.sans,
          }}
        >
          ✦ {banner}
        </div>
      )}

      {view === "boutique" && (
        <>
          <header style={css.header}>
            <div style={css.headerInner}>
              <div style={css.brandRow}>
                <div style={css.brandLeft}>
                  <HexEmblem size={38} />
                  <div>
                    <h1 style={css.brandTitle}>CRYSTALLINE AURA</h1>
                  </div>
                </div>

                <button
                  type="button"
                  style={css.stealthAtelierBtn}
                  onClick={() => setView(userEmail ? "atelier" : "login")}
                >
                  atelier
                </button>
              </div>

              <div style={css.searchBarBox}>
                <span style={{ color: "#384378", fontSize: "15px" }}>⌕</span>
                <input
                  type="text"
                  placeholder="Search pieces, brands, keywords..."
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
                      color: "#384378",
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
                  {loading
                    ? "Loading..."
                    : `${boutiqueProducts.length} ${boutiqueProducts.length === 1 ? "find" : "finds"}`}
                </span>
              </div>
            </div>
          </header>

          <div style={css.ribbon}>
            <span>You are already radiant—fashion is just the joy of playing with it.</span>
          </div>

          <main style={css.main}>
            {loading ? (
              <div style={{ ...css.card, textAlign: "center", padding: "36px 20px" }}>
                <p style={{ margin: 0, color: "#384378", fontSize: "14px", ...css.sans }}>
                  Gathering your collection...
                </p>
              </div>
            ) : boutiqueProducts.length === 0 ? (
              <div style={{ ...css.card, textAlign: "center", padding: "36px 20px" }}>
                <p style={{ margin: 0, color: "#465075", fontSize: "15px" }}>
                  No matching pieces found.
                </p>
              </div>
            ) : (
              <div style={css.productGrid}>
                {boutiqueProducts.map((item) => {
                  const href = normalizeUrl(item.productUrl);
                  return (
                    <article key={item.id} style={css.productCard}>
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
                              color: "#384378",
                              fontSize: "12px",
                              ...css.sans,
                            }}
                          >
                            No image provided
                          </div>
                        )}
                      </div>

                      <h2 style={css.productTitle}>{item.title}</h2>

                      {item.details && <p style={css.productDetails}>{item.details}</p>}

                      {href && (
                        <a href={href} target="_blank" rel="noreferrer" style={css.buyBtn}>
                          <span>VIEW PIECE</span>
                          <span>✦</span>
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
              <HexEmblem size={26} />
            </div>
            <div
              style={{
                fontSize: "12px",
                letterSpacing: "0.22em",
                color: "#1A213D",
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
                color: "#465075",
                ...css.sans,
              }}
            >
              Curated pieces &amp; affiliate selections. May earn from qualifying purchases.
            </p>
            <div
              style={{
                fontSize: "10px",
                letterSpacing: "0.2em",
                color: "#5F6A94",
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
              borderBottom: "1px solid #D9DDF0",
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
                  color: "#384378",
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
                  color: "#384378",
                  textTransform: "uppercase",
                  ...css.sans,
                }}
              >
                PRIVATE MANAGEMENT ACCESS
              </p>
            </div>

            <form onSubmit={handleLogin} style={css.card}>
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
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
                      color: "#F8F9FF",
                    }}
                  >
                    ATELIER MANAGER
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#D3D0FA",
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
                  LOGOUT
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
              <span style={{ fontSize: "22px", color: "#1A213D" }}>{products.length}</span>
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
                onSubmit={handleSaveProduct}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.target.tagName !== "TEXTAREA") {
                    e.preventDefault();
                  }
                }}
                style={{ ...css.card, marginBottom: "18px" }}
              >
                <h3 style={{ margin: "0 0 14px", fontSize: "18px", fontWeight: 500 }}>
                  {editingId ? "Edit Product" : "Add New Product"}
                </h3>

                <div style={{ display: "flex", flexDirection: "column", gap: "12px", width: "100%" }}>
                  <div style={css.fieldGroup}>
                    <label style={css.label}>PRODUCT TITLE &amp; BRAND</label>
                    <input
                      type="text"
                      placeholder="e.g., Levi's High Rise Jeans or Palmonas Gold Hoops"
                      value={form.title}
                      onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                      style={css.input}
                    />
                  </div>

                  <div style={css.fieldGroup}>
                    <label style={css.label}>DETAILS / SIZING / TAGS</label>
                    <textarea
                      placeholder="Add size, material, brand, or keywords (optional)"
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
                      <div style={{ fontSize: "12px", color: "#384378", ...css.sans }}>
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
                            border: "1px solid #C8CEE8",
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
                      placeholder="https://... (or upload from device above)"
                      value={form.imageUrl}
                      onChange={(e) => setForm((prev) => ({ ...prev, imageUrl: e.target.value }))}
                      style={css.input}
                    />
                  </div>

                  <div style={css.fieldGroup}>
                    <label style={css.label}>PRODUCT / AFFILIATE LINK (OPTIONAL)</label>
                    <input
                      type="text"
                      placeholder="https://..."
                      value={form.productUrl}
                      onChange={(e) => setForm((prev) => ({ ...prev, productUrl: e.target.value }))}
                      style={css.input}
                    />
                  </div>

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
                        setShowForm(false);
                        setEditingId(null);
                        setForm(emptyForm);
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
                return (
                  <div
                    key={item.id}
                    style={{
                      ...css.card,
                      padding: "14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          width: "60px",
                          height: "60px",
                          borderRadius: "10px",
                          backgroundColor: "#ECEEF8",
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
                            color: "#1B2038",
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
                              color: "#384378",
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

                    <div style={{ display: "flex", gap: "8px", flexShrink: 0 }}>
                      <button
                        type="button"
                        aria-label="Edit product"
                        onClick={() => handleOpenEdit(item)}
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "999px",
                          border: "1px solid #C8CEE8",
                          backgroundColor: "#FFFFFF",
                          color: "#232C52",
                          cursor: "pointer",
                        }}
                      >
                        ✎
                      </button>
                      <button
                        type="button"
                        aria-label="Delete product"
                        onClick={() => handleDeleteProduct(item.id)}
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "999px",
                          border: "1px solid #C8CEE8",
                          backgroundColor: "#FFFFFF",
                          color: "#465075",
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
