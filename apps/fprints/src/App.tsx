import { useCallback, useEffect } from "react";
import {
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";

import { Footer, Header, Nav, NewFeature, SignUpDialog } from "@/components";
import { useGetCollections, useGetProfile } from "@/hooks";
import { useHead } from "@/lib/head";
import { columnsFor, useBearStore } from "@/store";

const App = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [searchParams] = useSearchParams();
  const blueprintId = searchParams.get("blueprint_id");

  const { session, setCollections } = useBearStore();
  const setColumns = useBearStore((state) => state.setColumns);
  const showSignUpDialog = useBearStore((state) => state.showSignUpDialog);
  const setShowSignUpDialog = useBearStore(
    (state) => state.setShowSignUpDialog
  );
  const getCollections = useGetCollections();
  const getProfile = useGetProfile();

  useEffect(() => {
    if (getCollections.data) {
      setCollections(getCollections.data);
    }
  }, [getCollections.data]);

  const updateColumns = useCallback(() => {
    setColumns(columnsFor(window.innerWidth));
  }, [setColumns]);

  useEffect(() => {
    updateColumns();
    window.addEventListener("resize", updateColumns);
    return () => {
      window.removeEventListener("resize", updateColumns);
    };
  }, []);

  useEffect(() => {
    if (
      session &&
      getProfile.isError &&
      !getProfile.isLoading &&
      !getProfile.data
    ) {
      navigate(
        blueprintId
          ? `/new-profile?blueprint_id=${blueprintId}`
          : "/new-profile"
      );
    }
  }, [session, getProfile.isError, navigate]);

  // Pages inside (a blueprint, a user) replace the parts they know better.
  // Without a page's own canonical, Google would see the home page's.
  useHead({
    title: "Fprints | Factorio Blueprints",
    meta: {
      description:
        "Fprints - Share, discover, and search Factorio blueprints. Browse community blueprints for factories, layouts, and automation designs. Factory must grow!",
      keywords:
        "factorio, blueprints, blueprint books, design, layout, automation, gaming, reddit",
      "og:title": "Fprints | Factorio Blueprints",
      "og:description":
        "Share, discover, and search Factorio blueprints from the community",
      "og:image": "https://fprints-asset.b-cdn.net/og/og.webp",
      "og:type": "website",
      "og:url": `https://fprints.xyz${pathname}`,
    },
    canonical: `https://fprints.xyz${pathname}`,
  });

  return (
    <div className="mx-auto max-w-[2180px] px-4 pb-20 md:px-8">
      <Header />
      <Nav />
      <NewFeature />
      <SignUpDialog
        open={showSignUpDialog}
        onOpenChange={setShowSignUpDialog}
      />
      <Outlet />
      <Footer />
    </div>
  );
};

export default App;
