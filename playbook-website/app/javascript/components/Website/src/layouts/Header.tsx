import { useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom"
import { Flex, Image, Badge, SectionSeparator, FlexItem } from "playbook-ui";
// @ts-ignore
import PBLogoMobile from "../../../../images/pb-logo-mobile.svg";
// @ts-ignore
import SantaHat from "../../../../images/santa-hat.svg";
import KitSearch from "../components/KitSearch";
import { PlatformToggle } from "../components/PlatformToggle";
import DarkModeToggle from "../components/DarkModeToggle";
import { useDarkMode } from "../contexts/DarkModeContext";
import { isStagingHost, navigateSite, siteHref } from "../utils/siteNavigation";
import "./header.scss";

interface HeaderProps {
  PBversion: string;
  search_list: any[];
  global_props_and_tokens: any;
  platform: string;
  setPlatform: (platform: string) => void;
}

const Header = ({
  PBversion,
  search_list,
  global_props_and_tokens,
  platform,
  setPlatform,
}: HeaderProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { darkMode, setDarkMode } = useDarkMode();

  const isKitShowPage = /^\/kits\/[^/]+\/(react|rails)$/.test(location.pathname) ||
    /^\/kits\/advanced_table\/[^/]+\/(react|rails)$/.test(location.pathname);

  const isHappyHolidaysPage = /^\/happyholidays\/?$/.test(location.pathname);
  const isKitsPage = location.pathname === "/kits";
  const isKitsCategoryPage = /^\/kit_category\/[^/]+$/.test(location.pathname);

  useEffect(() => {
    if (!isKitShowPage && darkMode) {
      setDarkMode(false);
    }
  }, [isKitShowPage, darkMode, setDarkMode]);
  const brand = (
    <>
      <Image alt="" url={PBLogoMobile} />
      {isHappyHolidaysPage && <img alt="" className="desktop-brand__hat" src={SantaHat} />}
      <span>Nitro Playbook</span>
    </>
  );

  return (
    <>
      <Flex 
        className="pb--page--header--new"
        orientation="row" 
        align="center"
        display={{ xs: "none", sm: "none", md: "none", lg: "flex" }}
        dark={darkMode}
      >
        {/* Start Logo and Version Badge */}
        <FlexItem fixedSize="250px">
          <Flex
            orientation="row"
            align="center"
            gap="xs"
            justify="center"
            paddingTop="xs"
            paddingBottom="xxs"
            paddingX="md"
          >
            {isStagingHost() ? (
              <a className="desktop-brand" href={siteHref("/")}>
                {brand}
              </a>
            ) : (
              <Link className="desktop-brand" to="/">
                {brand}
              </Link>
            )}
            <Badge
              text={PBversion}
              dark={darkMode}
              variant="success"
              rounded
            />
          </Flex>
        </FlexItem>
        {/* End Logo and Version Badge */}

        <Flex justify={!isKitsPage && !isKitsCategoryPage && !isKitShowPage ? "end" : "between"} align="center" width="100%">
          {/* Start React/Rails Toggle */}
          {(isKitsPage || isKitsCategoryPage || isKitShowPage) && (
            <FlexItem paddingLeft="xl">
              <PlatformToggle platform={platform} setPlatform={setPlatform} />
            </FlexItem>
          )}
          {/* End React/Rails Toggle */}
          {/* Start Search Bar + dark mode toggle (only on kit show pages) */}
          <FlexItem paddingRight="md">
            <Flex
              orientation="row"
              align="stretch"
              paddingTop="xs"
              paddingBottom="xs"
              gap="md"
            >
              <KitSearch
                searchResetKey={`${location.pathname}${location.search}`}
                classname="desktop-kit-search-new"
                id="desktop-kit-search"
                kits={search_list}
                platform={platform}
                global_props_and_tokens={global_props_and_tokens}
                onNavigate={(path) => navigateSite(navigate, path)}
                marginBottom="none"
              />
              {isKitShowPage && <DarkModeToggle />}
            </Flex>
          </FlexItem>
          {/* End Search Bar + dark mode toggle */}
        </Flex>
      </Flex>
      <SectionSeparator width="100%" dark={darkMode} />
    </>
  );
};

export default Header;
