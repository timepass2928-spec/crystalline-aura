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
const CART_STORAGE_KEY = "crystalline_aura_cart_v1";
const CACHE_STORAGE_KEY = "crystalline_aura_products_cache_v1";
const MAX_IMAGE_CHARS = 750000;

const ATELIER_EMAIL = "crystalline2928@gmail.com";
const ATELIER_PASSWORD = "Z@inab2928";

const emptyForm = { title: "", details: "", imageUrl: "", productUrl: "" };

const JEWELLERY_KEYWORDS = [
  "earring", "jhumka", "hoop", "stud", "necklace", "choker", "pendant",
  "chain", "ring", "bracelet", "bangle", "kangan", "anklet", "jewel",
  "jewelry", "jewellery", "mangtikka", "brooch",
];

const BAG_KEYWORDS = [
  "handbag", "clutch", "tote", "sling", "purse", "potli", "bag", "backpack",
];

const ACCESSORY_KEYWORDS = [
  "watch", "sunglass", "sunglasses", "hair clip", "scrunchie", "belt",
  "scarf", "dupatta", "shawl",
];

const VIBE_TAGS = [
  { label: "Festive Accent", words: ["jhumka", "choker", "mangtikka", "bangle", "kangan", "potli", "gold", "pearl", "kundan"] },
  { label: "Day Edit", words: ["hoop", "stud", "tote", "sling", "pastel", "minimal", "brunch"] },
  { label: "Evening Shine", words: ["party", "evening", "date", "cocktail", "clutch", "pendant", "bracelet", "crystal", "wine"] },
  { label: "Everyday Chic", words: ["watch", "chain", "ring", "classic", "daily", "everyday"] },
];

const normalizeUrl = (raw) => {
  const t = (raw || "").trim();
  if (!t) return "";
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
};

const linkKey = (raw) => {
  const norm = normalizeUrl(raw).toLowerCase();
  if (!norm) return "";
  try {
    const u = new URL(norm);
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "")}${u.search}`;
  } catch {
    return norm.replace(/\/+$/, "");
  }
};

const shuffleList = (list) => {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const suggestTags = (title) => {
  const lower = (title || "").toLowerCase().trim();
  if (!lower) return "";
  const tags = JEWELLERY_KEYWORDS.some((k) => lower.includes(k))
    ? ["Jewellery", "Statement Accent"]
    : BAG_KEYWORDS.some((k) => lower.includes(k))
      ? ["Bag", "Carryall"]
      : ACCESSORY_KEYWORDS.some((k) => lower.includes(k))
        ? ["Accessory", "Finishing Touch"]
        : ["Accessory", "Curated Piece"];
  VIBE_TAGS.forEach(({ label, words }) => {
    if (words.some((w) => lower.includes(w))) tags.push(label);
  });
  return `Tags: ${Array.from(new Set(tags)).slice(0, 4).join(" · ")}`;
};

const readStorage = (key, fallback) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
};

const compressImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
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
        let q = 0.8;
        let dataUrl = canvas.toDataURL("image/jpeg", q);
        while (dataUrl.length > MAX_IMAGE_CHARS && q > 0.35) {
          q -= 0.1;
          dataUrl = canvas.toDataURL("image/jpeg", q);
        }
        if (dataUrl.length > MAX_IMAGE_CHARS) reject(new Error("Photo is still too large."));
        else resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

function Emblem({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
      <polygon points="24,3 42,13.5 42,34.5 24,45 6,34.5 6,13.5" stroke="#E5B869" strokeWidth="1.6" fill="#7A1C3B" />
      <circle cx="24" cy="24" r="6" stroke="#F6D59B" strokeWidth="1.3" />
      <circle cx="24" cy="24" r="2" fill="#F6D59B" />
    </svg>
  );
}

const s = {
  page: { minHeight: "100vh", background: "#FBF6F3", color: "#2A0D18", display: "flex", flexDirection: "column", fontFamily: "Georgia, serif" },
  sans: { fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  header: { background: "radial-gradient(circle at 20% 20%, #8C2347 0%, #5A122A 60%, #3B0A1B 100%)", borderBottom: "2px solid #D4A359", padding: "18px 14px", color: "#FFF9F5" },
  inner: { maxWidth: "1260px", margin: "0 auto", width: "100%", boxSizing: "border-box" },
  title: { margin: 0, fontSize: "19px", letterSpacing: "0.22em", fontWeight: 500, textTransform: "uppercase" },
  searchBox: { display: "flex", alignItems: "center", gap: "10px", background: "#FFFDFB", border: "1.5px solid #E5B869", borderRadius: "999px", padding: "10px 16px", marginTop: "14px" },
  searchInput: { flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: "#2A0D18", fontSize: "14px" },
  main: { flex: 1, maxWidth: "1260px", margin: "0 auto", width: "100%", padding: "20px 12px 44px", boxSizing: "border-box" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: "14px" },
  card: { background: "#FFFFFF", border: "1px solid #EAD6CE", borderRadius: "16px", padding: "10px", display: "flex", flexDirection: "column", boxShadow: "0 6px 18px rgba(90,18,42,0.06)" },
  frame: { position: "relative", aspectRatio: "4 / 4.5", borderRadius: "12px", overflow: "hidden", background: "#F8ECE7", marginBottom: "8px", cursor: "pointer" },
  img: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  pillBtn: { background: "#FDF5F0", color: "#6E1835", border: "1px solid #DFC2A8", borderRadius: "999px", padding: "7px 11px", fontSize: "10px", letterSpacing: "0.1em", textTransform: "uppercase", cursor: "pointer" },
  buyBtn: { width: "100%", height: "35px", display: "inline-flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #6E1835 0%, #96244A 100%)", color: "#FFF9F5", border: "1px solid #C8964E", borderRadius: "999px", fontSize: "10px", letterSpacing: "0.12em", textTransform: "uppercase", textDecoration: "none", boxSizing: "border-box" },
  input: { width: "100%", padding: "11px 13px", borderRadius: "12px", border: "1px solid #E2C8BC", background: "#FFFDFB", color: "#2A0D18", fontSize: "14px", boxSizing: "border-box" },
  backdrop: { position: "fixed", inset: 0, background: "rgba(28,6,14,0.68)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px", zIndex: 60 },
  modal: { background: "#FFFDFB", border: "2px solid #D4A359", borderRadius: "22px", maxWidth: "500px", width: "100%", maxHeight: "88vh", overflowY: "auto", padding: "18px", boxSizing: "border-box" },
  footer: { background: "#F6E7E0", borderTop: "2px solid #D4A359", padding: "22px 16px", textAlign: "center" },
};

export default function App() {
  const cached = readStorage(CACHE_STORAGE_KEY, []);
  const [products, setProducts] = useState(cached);
  const [shuffled, setShuffled] = useState(() => shuffleList(cached));
  const [syncing, setSyncing] = useState(cached.length === 0);
  const [favorites, setFavorites] = useState(() => readStorage(FAVORITES_STORAGE_KEY, []));
  const [cart, setCart] = useState(() => readStorage(CART_STORAGE_KEY, []));

  const [view, setView] = useState("boutique");
  const [search, setSearch] = useState("");
  const [onlySaved, setOnlySaved] = useState(false);
  const [selected, setSelected] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [banner, setBanner] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loginErr, setLoginErr] = useState("");
  const [unlocked, setUnlocked] = useState(false);

  const [filter, setFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [formErr, setFormErr] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const formRef = useRef(null);
  const seededShuffle = useRef(cached.length > 0);

  const notify = (msg) => {
    setBanner(msg);
    setTimeout(() => setBanner((prev) => (prev === msg ? "" : prev)), 3200);
  };

  useEffect(() => {
    document.title = "CRYSTALLINEAURA — Jewellery, Watches & Bags";
    const meta = document.querySelector('meta[name="description"]') || document.createElement("meta");
    meta.name = "description";
    meta.content = "Discover CRYSTALLINEAURA: curated jewellery, watches, bags, and accessories.";
    if (!meta.parentNode) document.head.appendChild(meta);
  }, []);

  useEffect(() => {
    try { localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites)); } catch {}
  }, [favorites]);

  useEffect(() => {
    try { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)); } catch {}
  }, [cart]);

  useEffect(() => {
    try { localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(products)); } catch {}
  }, [products]);

  useEffect(() => {
    const q = query(collection(db, PRODUCTS_COLLECTION), orderBy("createdAt", "desc"));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setProducts(list);
        setSyncing(false);
        setShuffled((prev) => {
          if (!seededShuffle.current || prev.length === 0) {
            seededShuffle.current = true;
            return shuffleList(list);
          }
          const map = new Map(list.map((item) => [item.id, item]));
          const seen = new Set(prev.map((item) => item.id));
          const kept = prev.filter((item) => map.has(item.id)).map((item) => map.get(item.id));
          return [...shuffleList(list.filter((item) => !seen.has(item.id))), ...kept];
        });
      },
      () => {
        setSyncing(false);
        notify("Showing cached collection.");
      }
    );
  }, []);

  const toggleFav = (id, e) => {
    if (e) e.stopPropagation();
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      notify(prev.includes(id) ? "Removed from saved" : "Saved to favorites");
      return next;
    });
  };

  const addCart = (item) => {
    setCart((prev) => {
      const hit = prev.find((x) => x.id === item.id);
      if (hit) return prev.map((x) => (x.id === item.id ? { ...x, qty: x.qty + 1 } : x));
      return [...prev, { id: item.id, title: item.title, imageUrl: item.imageUrl, productUrl: normalizeUrl(item.productUrl), qty: 1 }];
    });
    notify("Added to cart");
  };

  const changeQty = (id, delta) =>
    setCart((prev) => prev.map((x) => (x.id === id ? { ...x, qty: x.qty + delta } : x)).filter((x) => x.qty > 0));

  const cartCount = cart.reduce((sum, x) => sum + (x.qty || 1), 0);

  const handleLogin = (e) => {
    e.preventDefault();
    if (email.trim().toLowerCase() !== ATELIER_EMAIL.toLowerCase() || password !== ATELIER_PASSWORD) {
      setLoginErr("Invalid email or password.");
      return;
    }
    setLoginErr("");
    setUnlocked(true);
    setPassword("");
    setShowPass(false);
    setView("atelier");
    notify("Welcome to the Atelier");
  };

  const openForm = (item = null) => {
    setEditingId(item ? item.id : null);
    setForm(item ? { title: item.title || "", details: item.details || "", imageUrl: item.imageUrl || "", productUrl: item.productUrl || "" } : emptyForm);
    setFormErr("");
    setShowForm(true);
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImage(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
      notify("Photo attached");
    } catch (err) {
      notify(err.message || "Photo upload failed.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || uploading) return;
    setFormErr("");
    if (!form.title.trim()) return setFormErr("Please enter a product title.");

    const cleanUrl = normalizeUrl(form.productUrl);
    const key = linkKey(cleanUrl);
    if (key) {
      const dup = products.find((p) => p.id !== editingId && linkKey(p.productUrl) === key);
      if (dup) return setFormErr(`Link already used for "${dup.title}".`);
    }

    setSaving(true);
    try {
      const payload = { title: form.title.trim(), details: form.details.trim(), imageUrl: form.imageUrl.trim(), productUrl: cleanUrl };
      if (editingId) {
        await updateDoc(doc(db, PRODUCTS_COLLECTION, editingId), payload);
        notify("Product updated");
      } else {
        await addDoc(collection(db, PRODUCTS_COLLECTION), { ...payload, createdAt: Date.now() });
        notify("Product published");
      }
      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);
    } catch {
      setFormErr("Could not save product.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.title || "this piece"}"?`)) return;
    try {
      await deleteDoc(doc(db, PRODUCTS_COLLECTION, item.id));
      notify("Product deleted");
    } catch {
      notify("Delete failed.");
    }
  };

  const term = search.trim().toLowerCase();
  const visibleItems = shuffled.filter((item) => {
    if (onlySaved && !favorites.includes(item.id)) return false;
    if (!term) return true;
    return [item.title, item.details, item.productUrl].some((v) => (v || "").toLowerCase().includes(term));
  });

  const filterTerm = filter.trim().toLowerCase();
  const atelierItems = products.filter((item) =>
    !filterTerm ? true : [item.title, item.details, item.productUrl].some((v) => (v || "").toLowerCase().includes(filterTerm))
  );

  return (
    <div style={s.page}>
      {banner && (
        <div style={{ position: "fixed", top: "14px", left: "50%", transform: "translateX(-50%)", background: "#5A122A", color: "#FFF9F5", border: "1px solid #E5B869", padding: "9px 18px", borderRadius: "999px", fontSize: "13px", zIndex: 80, ...s.sans }}>
          ✦ {banner}
        </div>
      )}

      {cartOpen && (
        <div style={s.backdrop} onClick={() => setCartOpen(false)}>
          <div style={s.modal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <h2 style={{ margin: 0, fontSize: "19px", fontWeight: 500 }}>Cart ({cartCount})</h2>
              <div style={{ display: "flex", gap: "8px" }}>
                {cart.length > 0 && <button type="button" style={s.pillBtn} onClick={() => setCart([])}>Clear</button>}
                <button type="button" style={s.pillBtn} onClick={() => setCartOpen(false)}>✕</button>
              </div>
            </div>
            {cart.length === 0 ? (
              <p style={{ color: "#5C3A47", ...s.sans }}>Your cart is empty.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {cart.map((item) => (
                  <div key={item.id} style={{ display: "flex", gap: "10px", alignItems: "center", border: "1px solid #EAD6CE", borderRadius: "12px", padding: "8px", background: "#FFF" }}>
                    {item.imageUrl && <img src={item.imageUrl} alt={item.title} style={{ width: "52px", height: "52px", objectFit: "cover", borderRadius: "8px" }} />}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: "14px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.title}</div>
                      <div style={{ display: "flex", gap: "6px", alignItems: "center", marginTop: "6px", flexWrap: "wrap" }}>
                        <button type="button" style={s.pillBtn} onClick={() => changeQty(item.id, -1)}>−</button>
                        <span style={{ fontSize: "13px", ...s.sans }}>{item.qty}</span>
                        <button type="button" style={s.pillBtn} onClick={() => changeQty(item.id, 1)}>+</button>
                        {item.productUrl && <a href={item.productUrl} target="_blank" rel="noreferrer" style={{ ...s.pillBtn, textDecoration: "none" }}>Shop</a>}
                        <button type="button" style={s.pillBtn} onClick={() => changeQty(item.id, -item.qty)}>Remove</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {selected && (
        <div style={s.backdrop} onClick={() => setSelected(null)}>
          <div style={s.modal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
              <span style={{ fontSize: "11px", letterSpacing: "0.18em", color: "#7C1D3E", ...s.sans }}>LOOKBOOK</span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="button" style={s.pillBtn} onClick={(e) => toggleFav(selected.id, e)}>{favorites.includes(selected.id) ? "♥" : "♡"}</button>
                <button type="button" style={s.pillBtn} onClick={() => setSelected(null)}>✕</button>
              </div>
            </div>
            {selected.imageUrl && <img src={selected.imageUrl} alt={selected.title} style={{ width: "100%", maxHeight: "380px", objectFit: "cover", borderRadius: "14px", marginBottom: "12px" }} />}
            <h2 style={{ margin: "0 0 6px", fontSize: "20px", fontWeight: 500 }}>{selected.title}</h2>
            {selected.details && <p style={{ margin: "0 0 14px", fontSize: "13px", color: "#5C3A47", whiteSpace: "pre-line", ...s.sans }}>{selected.details}</p>}
            <div style={{ display: "flex", gap: "8px" }}>
              <button type="button" style={{ ...s.pillBtn, flex: 1, padding: "11px" }} onClick={() => addCart(selected)}>+ Cart</button>
              {normalizeUrl(selected.productUrl) && (
                <a href={normalizeUrl(selected.productUrl)} target="_blank" rel="noreferrer" style={{ ...s.buyBtn, flex: 1 }}>Shop Piece ✦</a>
              )}
            </div>
          </div>
        </div>
      )}

      {view === "boutique" && (
        <>
          <header style={s.header}>
            <div style={s.inner}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <Emblem size={38} />
                  <h1 style={s.title}>CRYSTALLINEAURA</h1>
                </div>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <button type="button" style={s.pillBtn} onClick={() => setCartOpen(true)}>Cart ({cartCount})</button>
                  <button type="button" style={{ ...s.pillBtn, opacity: 0.7 }} onClick={() => setView(unlocked ? "atelier" : "login")}>Atelier</button>
                </div>
              </div>
              <div style={s.searchBox}>
                <span style={{ color: "#8E2245" }}>⌕</span>
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search jewellery, watches, bags..." style={s.searchInput} />
                {search && <button type="button" onClick={() => setSearch("")} style={{ background: "none", border: "none", color: "#7C1D3E", cursor: "pointer", ...s.sans }}>Clear</button>}
                <span style={{ fontSize: "12px", color: "#7C1D3E", fontWeight: 600, ...s.sans }}>{visibleItems.length}</span>
              </div>
            </div>
          </header>

          <main style={s.main}>
            <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
              <button type="button" style={s.pillBtn} onClick={() => setOnlySaved((p) => !p)}>
                {onlySaved ? `♥ Saved (${favorites.length})` : `♡ Saved (${favorites.length})`}
              </button>
            </div>

            {syncing && visibleItems.length === 0 ? (
              <div style={{ ...s.card, textAlign: "center", padding: "36px" }}>Loading CRYSTALLINEAURA catalog...</div>
            ) : visibleItems.length === 0 ? (
              <div style={{ ...s.card, textAlign: "center", padding: "36px" }}>No matching pieces found.</div>
            ) : (
              <div style={s.grid}>
                {visibleItems.map((item) => {
                  const href = normalizeUrl(item.productUrl);
                  return (
                    <article key={item.id} style={s.card}>
                      <div style={s.frame} onClick={() => setSelected(item)}>
                        {item.imageUrl ? <img src={item.imageUrl} alt={item.title} style={s.img} /> : <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px", color: "#7C1D3E", ...s.sans }}>No image</div>}
                        <button type="button" onClick={(e) => toggleFav(item.id, e)} style={{ position: "absolute", top: "7px", right: "7px", ...s.pillBtn, padding: "4px 8px" }}>
                          {favorites.includes(item.id) ? "♥" : "♡"}
                        </button>
                      </div>
                      <h2 onClick={() => setSelected(item)} style={{ margin: "0 0 6px", fontSize: "14px", fontWeight: 500, cursor: "pointer" }}>{item.title}</h2>
                      {item.details && <p style={{ margin: "0 0 10px", fontSize: "12px", color: "#5C3A47", flex: 1, whiteSpace: "pre-line", ...s.sans }}>{item.details}</p>}
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        {href && <a href={href} target="_blank" rel="noreferrer" style={s.buyBtn}>View Piece ✦</a>}
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button type="button" style={{ ...s.pillBtn, flex: 1 }} onClick={() => addCart(item)}>+ Cart</button>
                          <button type="button" style={{ ...s.pillBtn, flex: 1 }} onClick={() => setSelected(item)}>Details</button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>

          <footer style={s.footer}>
            <div style={{ fontSize: "12px", letterSpacing: "0.2em", color: "#5A122A", fontWeight: 600 }}>CRYSTALLINEAURA</div>
            <div style={{ fontSize: "11px", color: "#5C3A47", marginTop: "4px", ...s.sans }}>Affiliate selections. May earn from qualifying purchases.</div>
          </footer>
        </>
      )}

      {view === "login" && (
        <main style={{ ...s.main, maxWidth: "440px", paddingTop: "36px" }}>
          <button type="button" style={{ ...s.pillBtn, marginBottom: "14px" }} onClick={() => setView("boutique")}>← Boutique</button>
          <form onSubmit={handleLogin} style={{ ...s.card, padding: "20px", gap: "14px" }}>
            <h2 style={{ margin: 0, fontWeight: 400, textAlign: "center" }}>Atelier Sign In</h2>
            <input type="text" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required style={s.input} />
            <div style={{ display: "flex", gap: "8px" }}>
              <input type={showPass ? "text" : "password"} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required style={s.input} />
              <button type="button" style={s.pillBtn} onClick={() => setShowPass((p) => !p)}>{showPass ? "Hide" : "Show"}</button>
            </div>
            {loginErr && <div style={{ color: "#8E1B37", fontSize: "13px", ...s.sans }}>{loginErr}</div>}
            <button type="submit" style={s.buyBtn}>Enter Atelier</button>
          </form>
        </main>
      )}

      {view === "atelier" && (
        <>
          <header style={s.header}>
            <div style={{ ...s.inner, display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span style={s.title}>ATELIER</span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button type="button" style={s.pillBtn} onClick={() => setView("boutique")}>Boutique</button>
                <button type="button" style={s.pillBtn} onClick={() => { setUnlocked(false); setShowForm(false); setView("boutique"); }}>Lock</button>
              </div>
            </div>
          </header>

          <main style={s.main}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "10px" }}>
              <h2 style={{ margin: 0, fontWeight: 400 }}>Items ({products.length})</h2>
              <button type="button" style={s.pillBtn} onClick={() => openForm()}>+ Add Piece</button>
            </div>

            {showForm && (
              <form ref={formRef} onSubmit={handleSave} style={{ ...s.card, padding: "16px", gap: "10px", marginBottom: "16px" }}>
                <input placeholder="Title & brand" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} style={s.input} />
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button type="button" style={s.pillBtn} onClick={() => setForm((p) => ({ ...p, details: suggestTags(p.title) || p.details }))}>✦ Auto Tags</button>
                </div>
                <textarea placeholder="Details / tags" value={form.details} onChange={(e) => setForm((p) => ({ ...p, details: e.target.value }))} style={{ ...s.input, minHeight: "76px" }} />
                <input type="file" accept="image/*" onChange={handleFile} style={{ fontSize: "13px", ...s.sans }} />
                {uploading && <div style={{ fontSize: "12px", color: "#7C1D3E", ...s.sans }}>Compressing photo...</div>}
                <input placeholder="Image URL (optional)" value={form.imageUrl} onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))} style={s.input} />
                <input placeholder="Affiliate link (optional)" value={form.productUrl} onChange={(e) => setForm((p) => ({ ...p, productUrl: e.target.value }))} style={s.input} />
                {formErr && <div style={{ color: "#8E1B37", fontSize: "13px", ...s.sans }}>{formErr}</div>}
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                  <button type="button" style={s.pillBtn} onClick={() => setShowForm(false)}>Cancel</button>
                  <button type="submit" style={s.pillBtn} disabled={saving || uploading}>{saving ? "Saving..." : "Save"}</button>
                </div>
              </form>
            )}

            <input placeholder="Filter collection..." value={filter} onChange={(e) => setFilter(e.target.value)} style={{ ...s.input, marginBottom: "12px" }} />

            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              {atelierItems.map((item) => (
                <div key={item.id} style={{ ...s.card, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                    {item.imageUrl && <img src={item.imageUrl} alt={item.title} style={{ width: "48px", height: "48px", objectFit: "cover", borderRadius: "8px" }} />}
                    <span style={{ fontSize: "14px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{item.title}</span>
                  </div>
                  <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                    <button type="button" style={s.pillBtn} onClick={() => openForm(item)}>Edit</button>
                    <button type="button" style={s.pillBtn} onClick={() => handleDelete(item)}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          </main>
        </>
      )}
    </div>
  );
}
