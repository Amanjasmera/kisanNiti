import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Droplets,
  MapPin,
  MessageSquare,
  Sprout,
  ThumbsUp,
  Tractor,
  Users,
} from 'lucide-react';

const INITIAL_POSTS = [
  {
    id: 'p1',
    author: 'Rajesh Patidar',
    village: 'Depalpur, Indore',
    timeAgo: '2 hrs ago',
    tag: 'Water Saving',
    title: 'Zero-Till Chana saved 2 borewell irrigation cycles!',
    body: 'Soybean katne ke baad khet bina jotai kiye (No-Till) Chana boya. Mitti mein nami bani rahi aur sirf 1 halka paani dene mein acchi fasal taiyar hui.',
    likes: 24,
    comments: [
      { author: 'Harish Choudhary', text: 'Bilkul sahi bhai, black soil mein residue se moisture save hota hai.' },
    ],
  },
  {
    id: 'p2',
    author: 'Sunita Chouhan',
    village: 'Mhow, Indore',
    timeAgo: '5 hrs ago',
    tag: 'Drip Irrigation',
    title: 'Drip se Wheat + Maize mein bijli aur paani dono bache',
    body: 'Humne 2 acre mein drip system lagaya. Paani sidha jadon mein gaya, kharpatwar kam hue aur borewell ka level dry season mein bhi stable raha.',
    likes: 31,
    comments: [
      { author: 'Vikram Patel', text: 'Drip ke saath soluble NPK dalne se yield bhi badhti hai.' },
    ],
  },
  {
    id: 'p3',
    author: 'Mahendra Solanki',
    village: 'Sanwer, Indore',
    timeAgo: '1 day ago',
    tag: 'Crop Diversity',
    title: 'Barish kam ho toh Jowar aur Chana best suraksha hain',
    body: 'Pichle saal jab monsoon break lamba hua, tab Jowar ne kam paani mein bhi poori upaj di. Saare acre ek hi fasal mein na lagayein.',
    likes: 19,
    comments: [],
  },
];

const CUMA_EXCHANGE_ITEMS = [
  {
    id: 'e1',
    title: 'Tractor kiraye par — 1 km door',
    detail: 'Mahindra 575 DI + Rotavator • Shared CUMA rate',
    savingNote: '20% below private rent',
  },
  {
    id: 'e2',
    title: 'Zero-Till Seed Drill — 1.4 km door',
    detail: 'Ideal for Soybean-to-Chana moisture saving',
    savingNote: '₹450/acre pooled',
  },
  {
    id: 'e3',
    title: 'Solar Drip Booster Pump — 2.0 km door',
    detail: 'Morning & evening group sharing slot',
    savingNote: 'Zero diesel cost',
  },
];

export default function KisanChaupalTab({
  cumaPooling,
  onEnableCumaAndOptimize,
}) {
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [likedIds, setLikedIds] = useState([]);
  const [openCommentId, setOpenCommentId] = useState(null);
  const [commentText, setCommentText] = useState('');

  const handleToggleLike = (postId) => {
    const alreadyLiked = likedIds.includes(postId);
    setLikedIds((prev) =>
      alreadyLiked ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, likes: p.likes + (alreadyLiked ? -1 : 1) }
          : p
      )
    );
  };

  const handleAddComment = (e, postId) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                { author: 'Aap (Indore Kisan)', text: commentText.trim() },
              ],
            }
          : p
      )
    );
    setCommentText('');
    setOpenCommentId(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28 }}
      className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12"
    >
      {/* Left Main Feed: 3 Realistic MP/Indore Farmer Posts */}
      <div className="min-w-0 space-y-4 lg:col-span-7">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Users className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-display text-base font-bold text-slate-900">
                Kisan Chaupal — Indore Farmer Experience Feed
              </h2>
              <p className="break-words text-xs text-slate-500">
                Peer tips on water conservation, No-Till moisture retention, and drip kheti
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            Malwa Cluster &bull; 3 Active Threads
          </span>
        </div>

        <div className="space-y-3.5">
          {posts.map((post, idx) => {
            const isLiked = likedIds.includes(post.id);
            const showComments = openCommentId === post.id;

            return (
              <motion.article
                key={post.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {post.author}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <MapPin className="h-3 w-3 text-emerald-600" />
                        {post.village}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        &bull; {post.timeAgo}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-sm font-bold text-emerald-800">
                      {post.title}
                    </h3>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-700 ring-1 ring-sky-200">
                    {post.tag === 'Water Saving' ? (
                      <Droplets className="h-3 w-3" />
                    ) : (
                      <Sprout className="h-3 w-3" />
                    )}
                    {post.tag}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-slate-700">
                  {post.body}
                </p>

                {/* Like & Comment Actions */}
                <div className="mt-3.5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleToggleLike(post.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                      isLiked
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    Helpful ({post.likes})
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenCommentId(showComments ? null : post.id)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Comments ({post.comments.length})
                  </button>
                </div>

                {showComments && (
                  <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3">
                    {post.comments.map((c, cIdx) => (
                      <div key={cIdx} className="text-xs text-slate-700">
                        <strong className="text-slate-900">{c.author}: </strong>
                        {c.text}
                      </div>
                    ))}
                    <form
                      onSubmit={(e) => handleAddComment(e, post.id)}
                      className="flex flex-wrap gap-2 pt-1 sm:flex-nowrap"
                    >
                      <input
                        type="text"
                        placeholder="Add your farming tip..."
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-emerald-600 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Reply
                      </button>
                    </form>
                  </div>
                )}
              </motion.article>
            );
          })}
        </div>
      </div>

      {/* Right Sidebar: Nearby Resource Exchange linked to CUMA Cooperative Sharing */}
      <aside className="min-w-0 space-y-4 lg:col-span-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="min-w-0 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm"
        >
          <div className="flex min-w-0 items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Tractor className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="break-words font-display text-sm font-bold text-slate-900">
                  Nearby Resource Exchange
                </h3>
                <p className="break-words text-[11px] text-slate-500">
                  Linked with CUMA Cooperative Sharing
                </p>
              </div>
            </div>
          </div>

          <div className="mt-3.5 min-w-0 space-y-2.5">
            {CUMA_EXCHANGE_ITEMS.map((item) => (
              <div
                key={item.id}
                className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
              >
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 break-words text-xs font-bold text-slate-900">
                    {item.title}
                  </p>
                  <span className="max-w-full break-words rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    {item.savingNote}
                  </span>
                </div>
                <p className="mt-1 break-words text-[11px] text-slate-500">{item.detail}</p>
              </div>
            ))}
          </div>

          {/* Link directly to CUMA Cooperative Sharing toggle */}
          <div className="mt-4 min-w-0 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold">
              <span className="text-slate-800">CUMA Cooperative Status:</span>
              <span
                className={
                  cumaPooling ? 'text-emerald-700' : 'text-amber-700'
                }
              >
                {cumaPooling ? 'ACTIVE (-20% Cost)' : 'INACTIVE'}
              </span>
            </div>
            <p className="mt-1 break-words text-[11px] text-slate-600">
              Pooling machinery through your local CUMA cuts tractor cost by 20% and saves 10% tractor hours in the LP optimiser.
            </p>
            <button
              type="button"
              onClick={onEnableCumaAndOptimize}
              className={`mt-3 flex w-full flex-wrap items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-center text-xs font-bold leading-snug break-words transition-colors ${
                cumaPooling
                  ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>
                {cumaPooling
                  ? 'CUMA Active — View Optimised Savings'
                  : 'Enable CUMA (-20% Cost) & Re-Optimise'}
              </span>
            </button>
          </div>
        </motion.div>
      </aside>
    </motion.div>
  );
}

