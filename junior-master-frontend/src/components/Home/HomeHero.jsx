"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { loaderFor } from "@/lib/imageLoader";
import { ChevronLeft, ChevronRight, ArrowRight, Sparkles, ShieldCheck, HeartHandshake, Award } from "lucide-react";
import { getProductThumbnail } from "@/utils/productImage";
import { apiClient } from "@/lib/apiClient";

export default function HomeHero({ heroSliders: initialHeroSliders = [], featuredProducts = [] }) {
    const [heroSliders, setHeroSliders] = useState(initialHeroSliders);
    const [currentSlide, setCurrentSlide] = useState(0);

    // Always sync fresh hero sliders client-side so Cloudflare/edge HTML caching never shows stale slides
    useEffect(() => {
        if (initialHeroSliders && initialHeroSliders.length > 0) {
            setHeroSliders(initialHeroSliders);
        }
        apiClient("/api/hero-sliders", { cache: "no-store" })
            .then((res) => {
                const fresh = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : null;
                // Only re-render when the slides really changed, so the banner doesn't jump (CLS)
                if (fresh) setHeroSliders((prev) => (JSON.stringify(prev) === JSON.stringify(fresh) ? prev : fresh));
            })
            .catch((err) => console.warn("Client hero-slider sync:", err));
    }, [initialHeroSliders]);

    // Sort sliders strictly by priority (asc)
    const sortedSliders = Array.isArray(heroSliders)
        ? [...heroSliders].sort((a, b) => (Number(a.priority) || 0) - (Number(b.priority) || 0))
        : [];

    const hasCmsSliders = sortedSliders.length > 0;

    // Auto rotate if multiple sliders
    useEffect(() => {
        if (!hasCmsSliders || sortedSliders.length <= 1) return;
        const timer = setInterval(() => {
            setCurrentSlide((prev) => (prev + 1) % sortedSliders.length);
        }, 6000);
        return () => clearInterval(timer);
    }, [hasCmsSliders, sortedSliders.length]);

    const activeSlide = hasCmsSliders ? sortedSliders[currentSlide] : null;

    // Check if CMS slider is text+product layout or purely a full-width cover graphic
    // If title has no letters (e.g. empty or symbol like "%"), treat as full-width cover graphic
    const cleanTitle = (activeSlide?.title || "").replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, "").trim();
    const isGraphicOnly = activeSlide && (!cleanTitle || (!activeSlide.title?.trim() && !activeSlide.sub_title?.trim()) || activeSlide.title?.trim() === "%");
    const isFullImageBanner = isGraphicOnly || !hasCmsSliders || !activeSlide;

    return (
        <section className="w-full py-4 sm:py-6 bg-white font-sans">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                
                {/* Main Hero Banner Container */}
                <div className={`relative w-full rounded-2xl sm:rounded-3xl overflow-hidden shadow-sm hover:shadow-md transition-shadow duration-300 border border-[#EFE8DF] bg-gradient-to-br from-[#1E3A8A] via-[#3B2C1A] to-[#172554] ${isFullImageBanner ? "" : "min-h-[380px] sm:min-h-[320px] md:aspect-[2.68/1] flex items-center"}`}>
                    
                    {/* CASE 1: CMS Slide is just a full cover image */}
                    {isGraphicOnly ? (
                        <div className="relative w-full">
                            <Image
                                src={activeSlide.image || "/banner.jpg"}
                                alt="Junior Master BD Banner"
                                width={2056}
                                height={765}
                                loading="eager"
                                fetchPriority="high"
                                loader={loaderFor(activeSlide.image)}
                                className="w-full h-auto block"
                                sizes="(max-width: 1280px) 100vw, 1280px"
                            />
                            {activeSlide.link && (
                                <Link
                                    href={activeSlide.link}
                                    className="absolute inset-0 z-10"
                                    aria-label="Shop Banner"
                                />
                            )}
                        </div>
                    ) : hasCmsSliders && activeSlide ? (
                        /* CASE 2: CMS Slide has Text + Product Image + Button */
                        <div className="relative z-10 w-full p-5 sm:p-8 md:p-14 flex flex-col md:flex-row items-center justify-between gap-6 sm:gap-8 pb-12 sm:pb-8">
                            {/* Ambient Soft Glows */}
                            <div className="absolute -top-20 -left-20 w-72 h-72 bg-[#E52D27]/20 rounded-full blur-3xl pointer-events-none" />
                            <div className="absolute -bottom-20 -right-20 w-72 h-72 bg-[#1E3A8A]/20 rounded-full blur-3xl pointer-events-none" />

                            {/* Left Text Content */}
                            <div className="w-full md:w-3/5 text-white z-10 text-center md:text-left">
                                {activeSlide.badge && (
                                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[#F8E7DE] text-[10px] sm:text-[11px] font-bold tracking-wider uppercase mb-2.5 sm:mb-4">
                                        <Sparkles size={11} className="text-[#E52D27]" />
                                        <span>{activeSlide.badge}</span>
                                    </div>
                                )}
                                
                                <h1 className="text-xl sm:text-3xl md:text-5xl font-extrabold tracking-tight text-white leading-tight mb-2 sm:mb-3">
                                    {activeSlide.title}
                                </h1>
                                
                                {activeSlide.sub_title && (
                                    <p className="text-xs sm:text-sm md:text-base text-[#DBEAFE] max-w-xl mx-auto md:mx-0 mb-4 sm:mb-6 line-clamp-2 leading-relaxed">
                                        {activeSlide.sub_title}
                                    </p>
                                )}

                                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-3">
                                    <Link
                                        href={activeSlide.link || (activeSlide.productId ? `/product/${activeSlide.productId}` : "/product")}
                                        className="inline-flex items-center gap-2 px-5 py-2.5 sm:px-6 sm:py-3 rounded-full bg-gradient-to-r from-[#E52D27] to-[#1E3A8A] hover:from-[#C62828] hover:to-[#172554] text-white text-xs sm:text-sm font-bold shadow-lg hover:shadow-xl transition-all duration-200 active:scale-95"
                                    >
                                        <span>Shop Now</span>
                                        <ArrowRight size={14} />
                                    </Link>
                                    {activeSlide.categoryLink && (
                                        <Link
                                            href={activeSlide.categoryLink}
                                            className="px-4 py-2.5 sm:px-5 sm:py-3 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold backdrop-blur-sm transition-colors border border-white/10"
                                        >
                                            Browse Categories
                                        </Link>
                                    )}
                                </div>
                            </div>

                            {/* Right Product Image Showcase (1:1 Aspect Ratio with Rounded Corners) */}
                            <div className="w-full md:w-2/5 flex justify-center items-center z-10">
                                <div className="relative aspect-square w-48 sm:w-64 md:w-80 rounded-2xl sm:rounded-3xl p-2.5 sm:p-3 bg-white/10 backdrop-blur-md border border-white/20 shadow-2xl flex items-center justify-center">
                                    <div className="relative w-full h-full rounded-xl sm:rounded-2xl overflow-hidden bg-white/5 flex items-center justify-center">
                                        <Image
                                            src={activeSlide.image || (activeSlide.product ? getProductThumbnail(activeSlide.product) : "/banner.jpg")}
                                            alt={activeSlide.title || "Featured Product"}
                                            fill
                                            loading="eager"
                                            fetchPriority="high"
                                            loader={loaderFor(activeSlide.image || (activeSlide.product ? getProductThumbnail(activeSlide.product) : null))}
                                            sizes="(max-width: 768px) 200px, 340px"
                                            className="object-cover rounded-xl sm:rounded-2xl"
                                        />
                                    </div>
                                    {activeSlide.product?.price && (
                                        <div className="absolute -bottom-2 -right-2 sm:-bottom-2.5 sm:-right-2.5 bg-white text-slate-900 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl shadow-xl border border-slate-100 flex flex-col items-center z-20">
                                            <span className="text-[8px] sm:text-[9px] uppercase font-bold text-slate-400">Special Price</span>
                                            <span className="text-xs sm:text-sm font-black text-primary">৳{activeSlide.product.price}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    ) : (
                        /* CASE 3: Default Curated Junior Master BD Full Banner */
                        <div className="relative w-full">
                            <Image
                                src="/banner.jpg"
                                alt="Junior Master BD Banner"
                                width={2056}
                                height={765}
                                loading="eager"
                                fetchPriority="high"
                                className="w-full h-auto block"
                                sizes="(max-width: 1280px) 100vw, 1280px"
                            />
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black/5 pointer-events-none" />
                            <Link
                                href="/product"
                                className="absolute inset-0 z-10"
                                aria-label="Shop Junior Master BD"
                            />
                        </div>
                    )}

                    {/* Left/Right Slider Controls if multiple CMS sliders exist */}
                    {hasCmsSliders && heroSliders.length > 1 && (
                        <>
                            <button
                                onClick={() => setCurrentSlide((prev) => (prev - 1 + heroSliders.length) % heroSliders.length)}
                                className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/20 hover:bg-white/40 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-95"
                                aria-label="Previous slide"
                            >
                                <ChevronLeft size={20} />
                            </button>
                            <button
                                onClick={() => setCurrentSlide((prev) => (prev + 1) % heroSliders.length)}
                                className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/20 hover:bg-white/40 text-white backdrop-blur-md flex items-center justify-center transition-all shadow-md active:scale-95"
                                aria-label="Next slide"
                            >
                                <ChevronRight size={20} />
                            </button>
                            {/* Slide Dots */}
                            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
                                {heroSliders.map((_, idx) => (
                                    <button
                                        key={idx}
                                        onClick={() => setCurrentSlide(idx)}
                                        className={`h-2 rounded-full transition-all ${
                                            idx === currentSlide ? "w-6 bg-white" : "w-2 bg-white/40"
                                        }`}
                                        aria-label={`Slide ${idx + 1}`}
                                    />
                                ))}
                            </div>
                        </>
                    )}
                </div>

                {/* Junior Master BD Value Propositions Bar below Banner */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mt-4 sm:mt-5">
                    <div className="flex items-center gap-3 p-3 sm:p-3.5 bg-[#F5F7FA]/50 hover:bg-[#F5F7FA] rounded-xl sm:rounded-2xl border border-[#EEF2F7] shadow-2xs transition-colors">
                        <div className="w-9 h-9 rounded-xl bg-[#FFF5F5] text-[#E52D27] flex items-center justify-center shrink-0">
                            <Sparkles size={18} />
                        </div>
                        <div>
                            <h4 className="text-xs sm:text-sm font-bold text-[#1E293B]">Safe & Kid-Friendly</h4>
                            <p className="text-[10px] sm:text-[11px] text-[#64748B]">Smart Toys for Little Superheroes</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 sm:p-3.5 bg-[#F5F7FA]/50 hover:bg-[#F5F7FA] rounded-xl sm:rounded-2xl border border-[#EEF2F7] shadow-2xs transition-colors">
                        <div className="w-9 h-9 rounded-xl bg-[#FFEBEE] text-[#E52D27] flex items-center justify-center shrink-0">
                            <ShieldCheck size={18} />
                        </div>
                        <div>
                            <h4 className="text-xs sm:text-sm font-bold text-[#1E293B]">Trusted Quality</h4>
                            <p className="text-[10px] sm:text-[11px] text-[#64748B]">Non-Toxic & Child-Safe</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 sm:p-3.5 bg-[#F5F7FA]/50 hover:bg-[#F5F7FA] rounded-xl sm:rounded-2xl border border-[#EEF2F7] shadow-2xs transition-colors">
                        <div className="w-9 h-9 rounded-xl bg-[#FFF5F5] text-[#E52D27] flex items-center justify-center shrink-0">
                            <Award size={18} />
                        </div>
                        <div>
                            <h4 className="text-xs sm:text-sm font-bold text-[#1E293B]">Learn Through Play</h4>
                            <p className="text-[10px] sm:text-[11px] text-[#64748B]">Fun &amp; Educational</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 sm:p-3.5 bg-[#F5F7FA]/50 hover:bg-[#F5F7FA] rounded-xl sm:rounded-2xl border border-[#EEF2F7] shadow-2xs transition-colors">
                        <div className="w-9 h-9 rounded-xl bg-[#FFEBEE] text-[#E52D27] flex items-center justify-center shrink-0">
                            <HeartHandshake size={18} />
                        </div>
                        <div>
                            <h4 className="text-xs sm:text-sm font-bold text-[#1E293B]">Nationwide COD</h4>
                            <p className="text-[10px] sm:text-[11px] text-[#64748B]">Pay cash on delivery</p>
                        </div>
                    </div>
                </div>

            </div>
        </section>
    );
}
