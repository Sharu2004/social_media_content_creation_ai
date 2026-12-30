from typing import Dict, List, Optional

from config import POSTER_DIMENSIONS
from models.schemas import (
    AudiencePromptItem,
    GenerateSocialKitRequest,
    GenerateSocialKitResponse,
    PostingOptionItem,
)

CATEGORY_HASHTAGS: Dict[str, List[str]] = {
    "Shoe Advertisement": ["#SneakerDrop", "#FootwearStyle", "#RunningShoes", "#Streetwear", "#StepUp"],
    "Fashion Advertisement": ["#FashionDrop", "#StyleInspo", "#OOTD", "#ModernStyle", "#WardrobeUpgrade"],
    "Food Advertisement": ["#FoodieFinds", "#FreshEats", "#TasteTheBest", "#FoodLovers", "#CravingNow"],
    "Electronics Advertisement": ["#TechGear", "#SmartTech", "#GadgetDrop", "#FutureReady", "#TechLifestyle"],
    "Cosmetics Advertisement": ["#GlowUp", "#BeautyEssentials", "#SkincareRoutine", "#CleanBeauty", "#SelfCare"],
    "Luxury Product Advertisement": ["#LuxuryLifestyle", "#CraftedExcellence", "#TimelessDesign", "#SignatureEdition", "#Exclusive"],
    "Festival Sale": ["#FestivalSale", "#FestiveDeals", "#CelebrateInStyle", "#SeasonOffer", "#SpecialSavings"],
    "Promotional Offer": ["#LimitedTimeOffer", "#FlashDeal", "#SaveBig", "#ShopNow", "#ExclusiveDeal"],
    "Product Advertisement": ["#NewArrival", "#MustHave", "#ProductLaunch", "#QualityCraft", "#ShopNow"],
}

PLATFORM_GUIDES: Dict[str, List[str]] = {
    "instagram_post": [
        "Download your poster as PNG (1080x1080) for sharp typography on Instagram Feed.",
        "Open Instagram -> New Post -> select the downloaded poster and crop at 1:1.",
        "Paste the generated caption; keep the hook and offer in the first 2 lines before 'more'.",
        "Add hashtags at the end of the caption or in the first comment, tag your product/location, and add Alt Text.",
    ],
    "instagram_portrait": [
        "Download your poster as PNG (1080x1350) — 4:5 portrait maximizes screen space in Instagram Feed.",
        "Upload to Instagram Feed at full 4:5 aspect ratio without zooming out.",
        "Lead the caption with the offer/CTA and include 8-15 relevant hashtags.",
        "Reply to early comments within 30 minutes to boost organic reach.",
    ],
    "instagram_story": [
        "Download your poster as PNG (1080x1920) for full-screen vertical Story/Reels cover.",
        "Upload to Instagram Stories, then add an interactive Link Sticker (pointing to your website) and Poll/Quiz sticker.",
        "Keep key text inside the safe center zone so profile headers and reply bars do not overlap it.",
        "Save the Story to a Highlight (e.g., 'Offers' or 'New Arrivals') so new visitors can still see it.",
    ],
    "facebook_post": [
        "Download your poster as PNG or JPEG (1200x630) for crisp Facebook Feed rendering.",
        "Create a Page post, attach the image, and place your website link directly in the caption.",
        "Use 3-5 focused hashtags and pin the post to the top of your Page during the promotion.",
        "Optionally boost the post to your defined target audience interests and age range.",
    ],
    "linkedin_post": [
        "Download your poster as PNG (1200x627) for LinkedIn Feed.",
        "Open with a value-driven insight or product story rather than a hard sell.",
        "Use 3-5 professional hashtags and place your website URL in the post or first comment.",
        "Tag relevant brand partners or team members to increase initial engagement.",
    ],
}


def _slug_tag(text: str) -> Optional[str]:
    cleaned = "".join(ch for ch in text.title() if ch.isalnum())
    if len(cleaned) >= 2:
        return f"#{cleaned}"
    return None


def _build_local_kit(req: GenerateSocialKitRequest) -> GenerateSocialKitResponse:
    prod = req.product_name.strip() or req.headline.strip() or "our latest release"
    brand = req.brand_name.strip()
    desc = req.product_description.strip() or req.subtitle.strip()
    dim = POSTER_DIMENSIONS.get(req.size_key, POSTER_DIMENSIONS["instagram_post"])

    lines: List[str] = []
    if req.headline.strip():
        lines.append(f"{req.headline.strip()} ✨")
    lines.append(f"Meet {prod}" + (f" by {brand}" if brand else "") + (f" — {desc}" if desc else "."))

    offer_parts: List[str] = []
    if req.discount_percentage and req.discount_percentage.strip():
        offer_parts.append(req.discount_percentage.strip())
    if req.price and req.price.strip():
        offer_parts.append(f"Now {req.price.strip()}")
    if offer_parts:
        lines.append("🔥 " + " • ".join(offer_parts))

    cta = (req.cta_text or "SHOP NOW").strip()
    if req.website_or_contact and req.website_or_contact.strip():
        lines.append(f"👉 {cta} at {req.website_or_contact.strip()}")
    else:
        lines.append(f"👉 {cta} — link in bio / DM to order!")

    caption = "\n\n".join(lines)

    base_tags = list(CATEGORY_HASHTAGS.get(req.category, CATEGORY_HASHTAGS["Product Advertisement"]))
    if brand:
        bt = _slug_tag(brand)
        if bt and bt not in base_tags:
            base_tags.append(bt)
    if req.product_name.strip():
        pt = _slug_tag(req.product_name.strip())
        if pt and pt not in base_tags and len(pt) <= 28:
            base_tags.append(pt)
    if req.discount_percentage and req.discount_percentage.strip():
        base_tags.append("#SpecialOffer")
    hashtags = base_tags[:10]

    audience_summary = (
        req.target_audience.strip()
        if req.target_audience and req.target_audience.strip()
        else f"Shoppers interested in {req.category.replace(' Advertisement', '').lower()} looking for {req.style.lower()} quality."
    )

    questions = [
        AudiencePromptItem(
            question="Who is your primary buyer (age, lifestyle, location)?",
            suggestion=audience_summary,
        ),
        AudiencePromptItem(
            question="What key problem or desire does this product solve?",
            suggestion=(
                req.audience_pain_point.strip()
                if req.audience_pain_point and req.audience_pain_point.strip()
                else f"Delivers standout design and everyday value ({desc or req.category})."
            ),
        ),
        AudiencePromptItem(
            question="What motivates them to click today?",
            suggestion=(
                f"Urgency from '{req.discount_percentage}' and clear '{cta}' call-to-action."
                if req.discount_percentage
                else f"Visual appeal + direct '{cta}' call-to-action."
            ),
        ),
        AudiencePromptItem(
            question="Which format & placement fits best?",
            suggestion=f"{dim['label']} ({dim['width']}x{dim['height']}px) — optimized for feed/story visibility.",
        ),
    ]

    steps = PLATFORM_GUIDES.get(req.size_key, PLATFORM_GUIDES["instagram_post"])

    options_to_enable = [
        PostingOptionItem(
            option="Alt Text / Accessibility",
            setting="Turn ON",
            reason=f"Add '{prod} — {req.headline or req.category}' so search & screen readers index your post.",
        ),
        PostingOptionItem(
            option="Tag Products / Shop",
            setting="Turn ON" if req.price else "Optional",
            reason="Lets viewers tap the product directly to see pricing and checkout.",
        ),
        PostingOptionItem(
            option="Location Tag",
            setting="Turn ON",
            reason="Boosts local discovery in city/regional feeds.",
        ),
        PostingOptionItem(
            option="High-Quality Upload (HD)",
            setting="Turn ON",
            reason="Prevents platform compression from blurring your poster typography.",
        ),
        PostingOptionItem(
            option="Link Sticker / Action Button" if req.size_key == "instagram_story" else "Pin / Boost Audience Filter",
            setting="Turn ON",
            reason=(
                f"Point directly to {req.website_or_contact or 'your store URL'} for instant clicks."
                if req.size_key == "instagram_story"
                else f"Target '{audience_summary[:60]}' when promoting or pinning this post."
            ),
        ),
    ]

    return GenerateSocialKitResponse(
        caption=caption,
        hashtags=hashtags,
        target_audience_summary=audience_summary,
        audience_questions=questions,
        posting_steps=steps,
        posting_options_to_enable=options_to_enable,
        provider="socialgen_local_copywriter",
    )


async def generate_social_kit(req: GenerateSocialKitRequest) -> GenerateSocialKitResponse:
    return _build_local_kit(req)
