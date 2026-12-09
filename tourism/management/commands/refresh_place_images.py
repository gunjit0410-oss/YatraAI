from django.core.cache import cache
from django.core.management.base import BaseCommand
from tourism.models import TouristPlace
from tourism.services.places_service import resolve_accurate_place_image, _match_local_verified_image


class Command(BaseCommand):
    help = 'Updates existing TouristPlace records with accurate, place-specific photographs via Wikimedia/local assets.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--force',
            action='store_true',
            help='Force re-resolution of all non-static place images and clear cached lookups.',
        )

    def handle(self, *args, **options):
        force = options.get('force', False)
        if force:
            cache.clear()
        places = TouristPlace.objects.all()
        updated = 0
        cleared = 0
        for p in places:
            local_img = _match_local_verified_image(p.name)
            if local_img:
                if p.image_url != local_img:
                    p.image_url = local_img
                    p.save(update_fields=['image_url'])
                    updated += 1
                continue

            # Replace generic/duplicate Unsplash URLs or missing URLs with verified place-specific Wikimedia photos
            needs_refresh = (
                force
                or not p.image_url
                or 'unsplash.com' in p.image_url
                or not p.image_url.startswith(('/static/', 'https://upload.wikimedia.org', 'https://thumb.wikimedia.org', '/api/place-photo/'))
            )
            if needs_refresh:
                resolved = resolve_accurate_place_image(p.name, city=p.city, state=p.state)
                p.image_url = resolved or ''
                p.save(update_fields=['image_url'])
                if resolved:
                    updated += 1
                else:
                    cleared += 1
                    self.stdout.write(f"FALLBACK_USED: {p.name} ({p.city}, {p.state})")
                else_note = resolved.split('/')[-1] if resolved else ''
                if resolved:
                    self.stdout.write(f"RESOLVED: {p.name} -> {else_note[:80]}")

        self.stdout.write(
            self.style.SUCCESS(
                f"Image accuracy refresh complete: updated={updated}, cleared_for_fallback={cleared}, total={places.count()}"
            )
        )
