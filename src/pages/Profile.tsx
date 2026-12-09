import { useEffect, useRef, useState, type RefObject } from "react";
import { api, APP_VERSION, fmt, fmtTime, isMobile, platform } from "../api";
import type { Detail } from "../types";
import { useStore } from "../store";
import { Avatar, Empty, Img } from "../components/ui";
import { IChevR, IClock, ILogout, ISettings, IStar, IUser } from "../icons";

/* 我的：结构固定（资料卡 + 我的收藏 / 观看历史）。
   收藏与观看记录都存在本地，所以未登录也照常展示；未登录时资料卡本身就是登录入口。 */
export default function Profile({ active }: { active: boolean }) {
  const { user, setLoginOpen, logout, history, favs, push } = useStore();
  const [tab, setTab] = useState<"fav" | "history">("fav");
  const scrollRef = useRef<HTMLDivElement>(null);

  return (
    <div className="absolute inset-0 bg-bg flex flex-col">
      <div className="shrink-0 px-4 pb-2 flex items-center" style={{ paddingTop: "calc(var(--sat, 0px) + 14px)" }}>
        <div className="text-[24px] font-bold text-on leading-none">我的</div>
        {isMobile && (
          <button onClick={() => push({ kind: "settings" })} aria-label="设置"
            className="ml-auto w-9 h-9 rounded-full bg-s3 flex items-center justify-center text-mut pressable">
            <ISettings size={17} strokeWidth={1.7} />
          </button>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 scroll-y px-4 pt-2 pb-24">
        {/* 资料卡：已登录 / 未登录（点开登录抽屉） */}
        {user ? (
          <div className="rounded-(--r-lg) bg-s1 p-4 elev-1 flex items-center gap-3.5 a-rise">
            <Avatar size={56} name={user.nickname} hue={280} ring />
            <div className="flex-1 min-w-0">
              <div className="text-[16px] font-bold text-on truncate">{user.nickname}</div>
              <div className="text-[11px] text-mut mt-0.5">@{user.username} · ID {user.id}</div>
              <div className="flex gap-3 mt-2 text-[10.5px] text-mut">
                <span>点赞 <b className="text-on">{fmt(user.counts?.like)}</b></span>
                <span>收藏 <b className="text-on">{fmt(user.counts?.collect)}</b></span>
                <span>关注 <b className="text-on">{fmt(user.counts?.following)}</b></span>
              </div>
            </div>
            <button onClick={async () => { await logout(); }}
              className="w-9 h-9 rounded-full bg-s3 flex items-center justify-center text-mut pressable" aria-label="退出登录">
              <ILogout size={17} />
            </button>
          </div>
        ) : (
          <button onClick={() => setLoginOpen(true)}
            className="w-full text-left rounded-(--r-lg) bg-s1 p-4 elev-1 flex items-center gap-3.5 pressable a-rise">
            <Avatar size={56} icon={<IUser size={26} />} hue={220} ring />
            <div className="flex-1 min-w-0">
              <div className="text-[16px] font-bold text-on">未登录</div>
              <div className="text-[11px] text-mut mt-0.5">登录后可同步点赞、收藏与评论</div>
              <div className="flex gap-3 mt-2 text-[10.5px] text-mut">
                <span>收藏 <b className="text-on">{favs.length}</b></span>
                <span>观看 <b className="text-on">{history.length}</b></span>
              </div>
            </div>
            <span className="flex items-center gap-0.5 h-8 pl-3 pr-2 rounded-full bg-primary text-on-primary text-[11.5px] font-semibold">
              登录<IChevR size={13} />
            </span>
          </button>
        )}

        {/* 我的内容 */}
        <div className="flex bg-s3 rounded-(--r-ctl) p-1 mt-4">
          {([["fav", "我的收藏"], ["history", "观看历史"]] as const).map(([k, l]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`flex-1 h-8 rounded-(--r-ctl) text-[12px] font-semibold pressable ${tab === k ? "tonal text-on-sec" : "text-mut"}`}
              style={tab === k ? { background: "var(--p-sec)", color: "var(--p-primary)" } : undefined}>{l}</button>
          ))}
        </div>

        <ProfileLibrary key={tab} scrollRef={scrollRef} active={active} historyTab={tab === "history"} />

        <div className="text-center text-[10px] text-dim mt-5">HGhub {APP_VERSION} · {platform === "android" ? "Android" : platform === "ios" ? "iOS" : platform === "macos" ? "macOS" : platform === "linux" ? "Linux" : "Windows"} 客户端</div>
      </div>
    </div>
  );
}

const BATCH = 12;

function ProfileLibrary({ scrollRef, active, historyTab }: {
  scrollRef: RefObject<HTMLDivElement | null>;
  active: boolean;
  historyTab: boolean;
}) {
  const { history, favs, clearHistory, push } = useStore();
  const [limit, setLimit] = useState(BATCH);
  // undefined = 待请求，null = 失败。按 ID 缓存，列表变动时仍按当前顺序渲染。
  const [details, setDetails] = useState<Partial<Record<number, Detail | null>>>({});
  const sentinelRef = useRef<HTMLDivElement>(null);
  const requestsRef = useRef(new Map<number, Promise<Detail>>());
  const ids = [...new Set(historyTab ? history.map((h) => h.id) : favs)];
  const visibleIds = ids.slice(0, limit);
  const pendingKey = active ? visibleIds.filter((id) => details[id] === undefined).join(",") : "";
  const failedIds = visibleIds.filter((id) => details[id] === null);
  const loading = pendingKey !== "";
  const hasMore = visibleIds.length < ids.length;

  useEffect(() => {
    if (!pendingKey) return;
    let alive = true;
    const pendingIds = pendingKey.split(",").map(Number);
    const requests = pendingIds.map((id) => {
      const existing = requestsRef.current.get(id);
      if (existing) return existing;
      const request = api.video(id);
      requestsRef.current.set(id, request);
      return request;
    });
    Promise.allSettled(requests).then((results) => {
      if (!alive) return;
      setDetails((previous) => {
        const next = { ...previous };
        results.forEach((result, i) => {
          next[pendingIds[i]] = result.status === "fulfilled" ? result.value : null;
        });
        return next;
      });
    });
    return () => { alive = false; };
  }, [pendingKey]);

  useEffect(() => {
    const root = scrollRef.current;
    const sentinel = sentinelRef.current;
    if (!active || !root || !sentinel || loading || !hasMore) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setLimit((previous) => previous + BATCH);
    }, { root, rootMargin: "0px 0px 320px" });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [scrollRef, active, loading, hasMore, limit]);

  return (
    <div className="mt-3">
      <div className="grid grid-cols-3 gap-2">
        {visibleIds.map((id, index) => {
          const card = details[id];
          if (!card) return null;
          const progress = historyTab ? history.find((entry) => entry.id === id) : undefined;
          return (
            <button key={id} onClick={() => push({
              kind: "feed", videoIds: ids, index,
              title: historyTab ? "观看历史" : "我的收藏",
              startEp: progress?.ep, startTime: progress?.t,
            })}
              className="relative rounded-(--r-sm) overflow-hidden bg-s1 elev-1 pressable" style={{ paddingTop: "133%" }}>
              <Img src={card.cover} />
              {!!progress && (
                <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-black/65 text-[9.5px] text-white/90 leading-none">
                  第 {progress.ep} 集{progress.t > 3 ? ` · ${fmtTime(progress.t)}` : ""}
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-1.5">
                <div className="text-[10.5px] text-white clamp-2 leading-tight">{card.title}</div>
              </div>
            </button>
          );
        })}
      </div>
      {!ids.length && (
        <Empty icon={historyTab ? <IClock size={24} /> : <IStar size={24} />}
          title={historyTab ? "还没有观看记录" : "还没有收藏"}
          sub={historyTab ? "看过的剧集会出现在这里" : "在剧集页点收藏，之后就能在这里找到"}
          action="去逛逛" onAction={() => push({ kind: "ranks" })} />
      )}
      <div ref={sentinelRef} />
      {loading && <div className="flex justify-center py-4"><div className="w-6 h-6 spinner" /></div>}
      {!!failedIds.length && (
        <button className="mt-3 w-full h-9 rounded-(--r-ctl) bg-s3 text-[12px] text-mut pressable"
          onClick={() => {
            failedIds.forEach((id) => requestsRef.current.delete(id));
            setDetails((previous) => {
              const next = { ...previous };
              failedIds.forEach((id) => { delete next[id]; });
              return next;
            });
          }}>
          重试加载 {failedIds.length} 条{historyTab ? "观看记录" : "收藏"}
        </button>
      )}
      {!!ids.length && historyTab && (
        <button onClick={clearHistory} className="mt-3 w-full h-9 rounded-(--r-ctl) bg-s3 text-[12px] text-mut pressable">清空观看历史</button>
      )}
    </div>
  );
}
