"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Product, Category, ContentStatus, ProductImage } from "../../lib/types/product";
import { Input } from "../ui/Input";
import { Select } from "../ui/Select";
import { Button } from "../ui/Button";
import { ProductSpecifications, SpecRow } from "./ProductSpecifications";
import { ProductImages } from "./ProductImages";
import { useCategories } from "../../hooks/useCategories";
import { useProductMutations } from "../../hooks/useProducts";
import { useMediaMutations } from "../../hooks/useMedia";
import { useToast } from "../ui/Toast";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ArrowLeft, Save, Globe, Eye, Plus, Trash2, Image as ImageIcon, Check, Archive, ArchiveRestore } from "lucide-react";
import { getCloudinaryUrl } from "../../lib/cloudinary";

interface ProductFormProps {
  initialData?: Product;
  isEditing?: boolean;
}

export function ProductForm({ initialData, isEditing = false }: ProductFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { data: categories = [] } = useCategories();
  const {
    createProduct,
    updateProduct,
    deleteProduct,
    archiveProduct,
    restoreProduct,
    isCreating,
    isUpdating,
    isPublishing,
    isDeleting,
    isArchiving,
    isRestoring,
  } = useProductMutations();
  const { uploadMedia, isUploading } = useMediaMutations();

  const [showArchiveDialog, setShowArchiveDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const [activeTab, setActiveTab] = useState<"basic" | "specs" | "images" | "seo" | "publishing">("basic");

  const [code, setCode] = useState(initialData?.code || "");
  const [name, setName] = useState(initialData?.name || "");
  const [slug, setSlug] = useState(initialData?.slug || "");
  const [isSlugManual, setIsSlugManual] = useState(Boolean(initialData?.slug));
  const [categoryId, setCategoryId] = useState(
    initialData?.category_id || (initialData as any)?.category?.id || ""
  );
  const [tag, setTag] = useState(initialData?.tag || "");
  const [shortDescription, setShortDescription] = useState(initialData?.short_description || "");
  const [description, setDescription] = useState(initialData?.description || "");
  const [features, setFeatures] = useState<string[]>(initialData?.features || [
    "Hot dip galvanized for long life",
    "High conductivity and low resistance",
    "Available in various sizes",
    "Suitable for all soil conditions"
  ]);
  const [applications, setApplications] = useState<string[]>(initialData?.applications || [
    "Substations and Power Generators",
    "Transmission & Distribution Towers",
    "Industrial Plants & Refineries"
  ]);
  const [specs, setSpecs] = useState<SpecRow[]>(
    initialData?.specifications?.map((s) => ({
      label: s.label,
      value: s.values?.value || s.values?.val || Object.values(s.values || {})[0] || "",
    })) || []
  );
  const [images, setImages] = useState<ProductImage[]>(initialData?.images || [
    { url: getCloudinaryUrl("/images/products/gi-earthing-electrode.svg"), alt: "GI Earthing Electrode" }
  ]);
  const [featured, setFeatured] = useState<boolean>(initialData?.featured || false);
  const [displayOrder, setDisplayOrder] = useState<number>(initialData?.display_order || 1);
  const [status, setStatus] = useState<ContentStatus>(initialData?.status || "draft");

  // SEO Fields
  const [seoTitle, setSeoTitle] = useState(initialData?.seo?.title || "");
  const [seoDescription, setSeoDescription] = useState(initialData?.seo?.description || "");

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (categories.length > 0 && !categoryId) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  const clearError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  };

  const handleNameChange = (val: string) => {
    setName(val);
    clearError("name");
    if (!isSlugManual) {
      const generatedSlug = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
      setSlug(generatedSlug);
      clearError("slug");
    }
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!code.trim()) errs.code = "Product code is required (e.g. 1-FEGI)";
    if (!name.trim()) errs.name = "Product name is required";
    if (!slug.trim()) errs.slug = "Product URL slug is required";
    if (!categoryId.trim()) errs.category_id = "Please select a category";
    if (!description.trim()) errs.description = "Product description is required";

    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setActiveTab("basic");
      return false;
    }
    return true;
  };

  const preparePayload = (): Partial<Product> => {
    return {
      code: code.trim(),
      name: name.trim(),
      slug: slug.trim(),
      category_id: categoryId,
      tag: tag.trim() || undefined,
      short_description: shortDescription.trim() || undefined,
      description: description.trim(),
      features: features.map((f) => f.trim()).filter(Boolean),
      applications: applications.map((a) => a.trim()).filter(Boolean),
      specifications: specs
        .filter((s) => s.label.trim() && s.value.trim())
        .map((s) => ({
          label: s.label.trim(),
          values: { value: s.value.trim() },
        })),
      images: images.filter((img) => img.url),
      featured,
      display_order: Number(displayOrder) || 1,
      status,
      seo: {
        title: seoTitle.trim() || `${name} | Forecast Earthings`,
        description: seoDescription.trim() || shortDescription.trim(),
      },
    };
  };

  const handleSubmit = async (e: React.FormEvent, targetStatus?: ContentStatus) => {
    e.preventDefault();
    if (!validate()) {
      toast("Please fix required form fields marked in red", "error");
      return;
    }

    const payload = preparePayload();
    if (targetStatus) payload.status = targetStatus;

    try {
      if (isEditing && initialData?.id) {
        await updateProduct({ id: initialData.id, data: payload });
        toast("Product updated successfully!");
        router.push("/products");
      } else {
        await createProduct(payload);
        toast("Product created successfully!");
        router.push("/products");
      }
    } catch (err: any) {
      const msg = err.message || "Failed to save product";
      if (msg.toLowerCase().includes("code")) {
        setErrors((prev) => ({ ...prev, code: msg }));
        setActiveTab("basic");
      } else if (msg.toLowerCase().includes("category")) {
        setErrors((prev) => ({ ...prev, category_id: msg }));
        setActiveTab("basic");
      } else if (msg.toLowerCase().includes("slug")) {
        setErrors((prev) => ({ ...prev, slug: msg }));
        setActiveTab("basic");
      }
      toast(msg, "error");
    }
  };

  const handleArchive = async () => {
    if (!initialData?.id) return;
    try {
      await archiveProduct(initialData.id);
      toast(`"${name || initialData.name}" added to archive`);
      setShowArchiveDialog(false);
      router.push("/products");
    } catch (err: any) {
      toast(err.message || "Failed to archive product", "error");
    }
  };

  const handleRestore = async () => {
    if (!initialData?.id) return;
    try {
      await restoreProduct(initialData.id);
      setStatus("draft");
      toast(`"${name || initialData.name}" restored from archive to draft`);
    } catch (err: any) {
      toast(err.message || "Failed to restore product", "error");
    }
  };

  const handlePermanentDelete = async () => {
    if (!initialData?.id) return;
    try {
      await deleteProduct(initialData.id, true);
      toast(`"${name || initialData.name}" permanently deleted`);
      setShowDeleteDialog(false);
      router.push("/products");
    } catch (err: any) {
      toast(err.message || "Failed to permanently delete product", "error");
    }
  };

  const primaryImage = images[0]?.url || getCloudinaryUrl("/images/products/gi-earthing-electrode.svg");

  return (
    <form onSubmit={(e) => handleSubmit(e)} className="space-y-6">
      {/* Breadcrumbs matching Screen 4 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2 text-xs font-semibold text-slate-500">
          <Link href="/products" className="hover:text-slate-900 transition-colors">
            Products
          </Link>
          <span>&gt;</span>
          <span className="text-[#0062E3]">{isEditing ? "Edit Product" : "Add Product"}</span>
        </div>

        {isEditing && slug && (
          <a
            href={`http://localhost:3000/products/${slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Eye className="mr-1.5 h-3.5 w-3.5 text-slate-400" /> View on Live Site
          </a>
        )}
      </div>

      {/* Tab Navigation Pill Bar matching Screen 4 */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-3">
        {[
          { id: "basic", label: "Basic Info" },
          { id: "specs", label: "Specifications" },
          { id: "images", label: "Images" },
          { id: "seo", label: "SEO" },
          { id: "publishing", label: "Publishing" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-all ${
              activeTab === tab.id
                ? "bg-[#0062E3] text-white shadow-xs"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content: Basic Info */}
      {activeTab === "basic" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Columns: Inputs */}
          <div className="lg:col-span-2 space-y-4 rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Product Code *"
                placeholder="1-FEGI"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  clearError("code");
                }}
                error={errors.code}
              />

              <Input
                label="Product Name *"
                placeholder="GI Earthing Electrode"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                error={errors.name}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Slug *"
                placeholder="gi-earthing-electrode"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setIsSlugManual(true);
                  clearError("slug");
                }}
                error={errors.slug}
              />

              <Select
                label="Category *"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  clearError("category_id");
                }}
                options={[
                  { label: "Select a Category...", value: "" },
                  ...categories.map((c) => ({ label: c.name, value: c.id })),
                ]}
                error={errors.category_id}
              />
            </div>

            <div>
              <Input
                label="Badge / Tag (Optional)"
                placeholder="e.g. Best Seller, ISO Certified, Maintenance Free"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Short Description
              </label>
              <textarea
                rows={2}
                placeholder="High quality GI earthing electrode for industrial safety..."
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/10 outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Description *
              </label>
              <textarea
                rows={4}
                placeholder="Our GI Earthing Electrodes are manufactured using high grade pipes to ensure high conductivity and corrosion resistance..."
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  clearError("description");
                }}
                className={`w-full rounded-lg border p-3 text-xs text-slate-900 focus:outline-none transition-all ${
                  errors.description
                    ? "border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100"
                    : "border-slate-300 focus:border-brand focus:ring-2 focus:ring-brand/10"
                }`}
              />
              {errors.description && <p className="text-xs text-red-600 font-medium mt-1">{errors.description}</p>}
            </div>

            {/* Features Bullet List matching Screen 4 */}
            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-700">Features</label>
                <button
                  type="button"
                  onClick={() => setFeatures([...features, ""])}
                  className="text-xs font-bold text-[#0062E3] hover:underline flex items-center"
                >
                  <Plus className="h-3 w-3 mr-1" /> Add Feature
                </button>
              </div>

              <div className="space-y-2">
                {features.map((feat, idx) => (
                  <div key={idx} className="flex items-center space-x-2">
                    <div className="h-2 w-2 rounded-full bg-slate-400 flex-shrink-0" />
                    <Input
                      placeholder="e.g. Hot dip galvanized for long life"
                      value={feat}
                      onChange={(e) => {
                        const updated = [...features];
                        updated[idx] = e.target.value;
                        setFeatures(updated);
                      }}
                      className="py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setFeatures(features.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-red-500 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Applications Bullet List */}
            <div className="pt-3 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-700">Applications</label>
                <button
                  type="button"
                  onClick={() => setApplications([...applications, ""])}
                  className="text-xs font-bold text-[#0062E3] hover:underline flex items-center"
                >
                  <Plus className="h-3 w-3 mr-1" /> Add Application
                </button>
              </div>

              <div className="space-y-2">
                {applications.map((app, idx) => (
                  <div key={idx} className="flex items-center space-x-2">
                    <div className="h-2 w-2 rounded-full bg-blue-500 flex-shrink-0" />
                    <Input
                      placeholder="e.g. Substation earthing, Transmission towers"
                      value={app}
                      onChange={(e) => {
                        const updated = [...applications];
                        updated[idx] = e.target.value;
                        setApplications(updated);
                      }}
                      className="py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setApplications(applications.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-red-500 p-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Product Image Box matching Screen 4 */}
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4 text-center">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700">Product Image</label>
                <span className="text-[11px] text-slate-400">{images.length} image{images.length !== 1 ? "s" : ""}</span>
              </div>
              
              <div className="h-48 w-full rounded-lg border border-slate-200 bg-slate-50/50 p-4 flex items-center justify-center overflow-hidden">
                {primaryImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={primaryImage} alt={name || "Product"} className="h-full w-full object-contain" />
                ) : (
                  <ImageIcon className="h-12 w-12 text-slate-300" />
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="inline-flex w-full items-center justify-center rounded-lg bg-[#0062E3] hover:bg-[#0052C2] text-white px-3 py-2 text-xs font-semibold cursor-pointer shadow-xs transition-colors">
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  <span>{isUploading ? "Uploading..." : "Upload New Image"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploading}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const res = await uploadMedia({ file, folder: "products" });
                        setImages([{ url: res.url, alt: res.original_name, media_id: res.id }, ...images]);
                        toast("Image uploaded successfully!");
                      } catch (err: any) {
                        toast(err.message || "Failed to upload image", "error");
                      }
                    }}
                    className="hidden"
                  />
                </label>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => setActiveTab("images")}
                >
                  Manage All Images ({images.length})
                </Button>
              </div>

              {/* Mini Thumbnails */}
              {images.length > 1 && (
                <div className="flex items-center justify-center space-x-2 pt-1 overflow-x-auto">
                  {images.map((img, i) => (
                    <div key={i} className="h-10 w-10 rounded border border-slate-200 p-0.5 overflow-hidden flex-shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.url} alt="" className="h-full w-full object-contain" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab Content: Specifications */}
      {activeTab === "specs" && (
        <div className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <ProductSpecifications specs={specs} onChange={setSpecs} />
        </div>
      )}

      {/* Tab Content: Images */}
      {activeTab === "images" && (
        <div className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <ProductImages images={images} onChange={setImages} />
        </div>
      )}

      {/* Tab Content: SEO */}
      {activeTab === "seo" && (
        <div className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4 max-w-2xl">
          <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
            Search Engine Optimization (SEO)
          </h3>
          <Input
            label="Meta Title"
            placeholder="Custom page title for Google..."
            value={seoTitle}
            onChange={(e) => setSeoTitle(e.target.value)}
          />
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Meta Description</label>
            <textarea
              rows={3}
              placeholder="Google search result snippet..."
              value={seoDescription}
              onChange={(e) => setSeoDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs text-slate-900 focus:border-brand focus:ring-2 focus:ring-brand/10 outline-none"
            />
          </div>
        </div>
      )}

      {/* Tab Content: Publishing */}
      {activeTab === "publishing" && (
        <div className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4 max-w-md">
          <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
            Publishing Status & Visibility
          </h3>
          <Select
            label="Content Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as ContentStatus)}
            options={[
              { label: "Draft", value: "draft" },
              { label: "Published", value: "published" },
              { label: "Archived", value: "archived" },
            ]}
          />
          <div className="flex items-center space-x-3 pt-2">
            <input
              type="checkbox"
              id="featured"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand"
            />
            <label htmlFor="featured" className="text-xs font-semibold text-slate-800 cursor-pointer">
              Feature on Home Page
            </label>
          </div>
          <Input
            label="Display Order"
            type="number"
            value={displayOrder}
            onChange={(e) => setDisplayOrder(Number(e.target.value))}
          />
        </div>
      )}

      {/* Bottom Action Bar: Cancel, Save Draft, Publish, Archive, Permanent Delete */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-200 pt-4">
        {/* Left Side: Archive & Permanent Delete for existing products */}
        <div className="flex items-center space-x-2 w-full sm:w-auto">
          {isEditing && (
            <>
              {status === "archived" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleRestore}
                  isLoading={isRestoring}
                  className="text-amber-700 border-amber-300 hover:bg-amber-50"
                >
                  <ArchiveRestore className="mr-1.5 h-4 w-4 text-amber-600" /> Restore from Archive
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="warning"
                  onClick={() => setShowArchiveDialog(true)}
                  isLoading={isArchiving}
                >
                  <Archive className="mr-1.5 h-4 w-4" /> Add to Archive
                </Button>
              )}

              <Button
                type="button"
                variant="danger"
                onClick={() => setShowDeleteDialog(true)}
                isLoading={isDeleting}
              >
                <Trash2 className="mr-1.5 h-4 w-4" /> Permanent Delete
              </Button>
            </>
          )}
        </div>

        {/* Right Side: Cancel, Save Draft, Publish */}
        <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/products")}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={(e) => handleSubmit(e, "draft")}
            isLoading={isCreating || isUpdating}
          >
            <Save className="mr-1.5 h-4 w-4" /> Save Draft
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={(e) => handleSubmit(e, "published")}
            isLoading={isCreating || isUpdating || isPublishing}
          >
            <Globe className="mr-1.5 h-4 w-4" /> {isEditing ? "Update & Publish" : "Publish Product"}
          </Button>
        </div>
      </div>

      {/* Archive Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showArchiveDialog}
        onClose={() => setShowArchiveDialog(false)}
        onConfirm={handleArchive}
        title="Add Product to Archive"
        message={`Are you sure you want to archive "${name || initialData?.name}"? It will be hidden from the public website catalogue and can be restored at any time.`}
        confirmText="Add to Archive"
        variant="warning"
        isLoading={isArchiving}
      />

      {/* Permanent Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={handlePermanentDelete}
        title="Permanently Delete Product"
        message={`Are you sure you want to permanently delete "${name || initialData?.name}"? This action cannot be undone and will permanently remove this product from the database.`}
        confirmText="Permanent Delete"
        variant="danger"
        isLoading={isDeleting}
      />
    </form>
  );
}
