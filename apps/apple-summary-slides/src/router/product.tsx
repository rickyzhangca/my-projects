import type { MetaArgs } from "react-router";
import { useParams } from "react-router";

import { SlideList } from "@/components/slide-list";
import { products, slidesOfProduct } from "@/data/slides";
import { pageMeta } from "@/lib/meta";
import { pageData } from "@/lib/structured-data";

import NotFoundRoute from "./not-found";

const find = (slug = "") => products.find((product) => product.slug === slug);

export const meta = ({ params }: MetaArgs) => {
  const product = find(params.slug);
  if (product === undefined) {
    return [{ title: "Not Found - Apple Summary Slides" }];
  }
  const description = `A collection of the "bento" summary slides created by Apple for ${product.name}`;
  const path = `/products/${product.slug}`;
  return [
    ...pageMeta(product.name, description, path),
    pageData({
      description,
      name: `Slides for ${product.name}`,
      path,
      slides: slidesOfProduct(product.slug),
    }),
  ];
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
