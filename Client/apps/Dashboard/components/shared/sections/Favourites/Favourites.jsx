import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePreferences } from '../../../../../web/components/providers/PreferencesProvider';
import ListingCard from '../../../../../web/components/marketplace/listings/ListingCard';
import { FAVORITES_EVENT, readFavorites } from '../../../../../web/lib/listings/favorites';
import Icon from '../icons';

function DashboardTitle({ title }) {
  const words = String(title ?? '').trim().split(/\s+/);
  const lastWord = words.pop() ?? '';
  const firstWords = words.join(' ');

  return (
    <h1 className="db-title">
      {firstWords && <span className="db-title-start">{firstWords}</span>}
      {firstWords && ' '}
      <span className={firstWords ? 'db-title-end' : undefined}>{lastWord}</span>
    </h1>
  );
}

export default function FavoritesGrid() {
  const { t } = usePreferences();
  const [favorites, setFavorites] = useState([]);

  useEffect(() => {
    const sync = () => setFavorites(readFavorites());
    sync();
    window.addEventListener(FAVORITES_EVENT, sync);
    window.addEventListener('bikia-auth-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(FAVORITES_EVENT, sync);
      window.removeEventListener('bikia-auth-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const labels = {
    favorite: t('listings.favorite'),
    removeFavorite: t('listings.removeFavorite'),
    noImage: t('listings.noImage'),
    viewDetails: t('listings.viewDetails'),
    quantity: t('listings.quantity'),
    currency: t('auc.unit.egp'),
  };

  const listingFavorites = favorites.filter((item) => (item.kind ?? 'listing') === 'listing');
  const auctionFavorites = favorites.filter((item) => item.kind === 'auction');
  const total = listingFavorites.length + auctionFavorites.length;

  return (
    <div className={"db-root"}>
      <header className={"db-header"}>
        <div className={"db-titleRow"}>
          <DashboardTitle title={t('dash.favorites')} />
          <span className={"db-countBadge"}>{total}</span>
        </div>
      </header>

      {total ? (
        <ul className={"db-favGrid"}>
          {listingFavorites.map((listing) => (
            <ListingCard
              key={`l-${listing.id}`}
              listing={{ ...listing, href: listing.href ?? `/listings/${listing.id}` }}
              labels={labels}
            />
          ))}
          {auctionFavorites.map((auction) => (
            <li key={`a-${auction.id}`} className="db-favAuction">
              <Link href={`/auctions/${auction.id}`} className="db-favAuctionLink">
                {auction.image ? (
                  <img src={auction.image} alt={auction.title ?? ''} loading="lazy" />
                ) : (
                  <span className="db-favAuctionNoImage">
                    <Icon name="heart" size={22} />
                  </span>
                )}
                <span className="db-favAuctionBody">
                  <strong>{auction.title}</strong>
                  <small>{t('auc.title') || 'Auction'}</small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className={"db-empty"}>
          <span className={"db-emptyIcon"}>
            <Icon name="heart" size={22} />
          </span>
          <strong>{t('dash.favoritesEmpty')}</strong>
        </div>
      )}
    </div>
  );
}
