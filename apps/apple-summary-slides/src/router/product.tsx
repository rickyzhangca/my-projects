import type { MetaArgs } from "react-router";
import { useParams } from "react-router";

import { SlideList } from "@/components/slide-list";
import { products, slidesOfProduct } from "@/data/slides";
import { pageMeta } from "@/lib/meta";

import NotFoundRoute from "./not-found";

const find = (slug = "") => products.find((product) => product.slug === slug);

export const meta = ({ params }: MetaArgs) => {
  const product = find(params.slug);
  return product === undefined
    ? [{ title: "Not Found - Apple Summary Slides" }]
    : pageMeta(
        product.name,
        `A collection of the "bento" summary slides created by Apple for ${product.name}`,
        `/products/${product.slug}`
      );
};

export default function ProductRoute() {
  const { slug } = useParams();
  const product = find(slug);
  if (product === undefined) {
    return <NotFoundRoute />;
  }
  return (
    <SlideList
      heading={`Slides for ${product.name}`}
      link="product"
      slides={slidesOfProduct(product.slug)}
    />
  );
}
