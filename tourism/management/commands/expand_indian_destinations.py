import csv
import os
from django.conf import settings
from django.core.management.base import BaseCommand
from django.db.models import Q
from tourism.models import TouristPlace
from tourism.services.places_service import (
    INDIAN_STATES_AND_UTS,
    NON_PLACE_EXACT_NAMES,
    STATE_BOUNDING_BOXES,
    build_exact_state_q,
    discover_places_for_state,
    normalize_state_name,
)


class Command(BaseCommand):
    help = 'Purges invalid/mislabeled state rows and expands verified destinations across all 28 States & 8 UTs.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--min-per-state',
            type=int,
            default=4,
            help='Minimum desired places per Indian State/UT',
        )

    def handle(self, *args, **options):
        min_per_state = options.get('min_per_state', 4)

        # 1. Remove corrupted "India" state entries or generic non-place titles
        removed = 0
        for p in TouristPlace.objects.all():
            nl = p.name.strip().lower()
            norm_st = normalize_state_name(p.state)
            bbox = STATE_BOUNDING_BOXES.get(norm_st.lower())
            bad_name = nl in NON_PLACE_EXACT_NAMES or nl.startswith(('list of ', 'tourism in '))
            bad_state = norm_st.lower() == 'india' or not bbox
            out_of_bbox = False
            if bbox:
                min_lat, max_lat, min_lng, max_lng = bbox
                if not (min_lat <= p.latitude <= max_lat and min_lng <= p.longitude <= max_lng):
                    out_of_bbox = True
            if bad_name or bad_state or out_of_bbox:
                self.stdout.write(f"PURGED invalid record: {p.name} | {p.state} ({p.latitude}, {p.longitude})")
                p.delete()
                removed += 1
            elif p.state != norm_st:
                p.state = norm_st
                p.save(update_fields=['state'])

        self.stdout.write(self.style.WARNING(f"Cleanup complete: purged {removed} invalid/cross-state records."))

        # 2. Expand states & UTs that currently have fewer than min_per_state verified places
        for entry in INDIAN_STATES_AND_UTS:
            st_name = entry['name']
            count = TouristPlace.objects.filter(build_exact_state_q(st_name)).count()
            if count < min_per_state:
                self.stdout.write(f"Discovering verified places for {st_name} (current={count})...")
                discovered = discover_places_for_state(st_name, limit=8)
                self.stdout.write(f"  -> {st_name}: now {len(discovered)} places")

        # 3. Export complete verified catalog to data/tourist_places.csv so fresh deploys stay accurate
        csv_path = os.path.join(settings.BASE_DIR, 'data', 'tourist_places.csv')
        fieldnames = [
            'name', 'state', 'city', 'category', 'description', 'short_description',
            'best_time', 'estimated_cost', 'recommended_duration', 'latitude', 'longitude',
            'rating', 'image_url', 'tags', 'is_hidden_gem', 'sustainability_score'
        ]
        all_places = TouristPlace.objects.exclude(Q(state__iexact='India') | Q(name__iexact='India')).order_by('state', 'name')
        with open(csv_path, mode='w', encoding='utf-8', newline='') as f:
            writer = csv.DictWriter(f, fieldnames=fieldnames)
            writer.writeheader()
            for p in all_places:
                writer.writerow({
                    'name': p.name,
                    'state': p.state,
                    'city': p.city,
                    'category': p.category,
                    'description': p.description,
                    'short_description': p.short_description,
                    'best_time': p.best_time,
                    'estimated_cost': p.estimated_cost,
                    'recommended_duration': p.recommended_duration,
                    'latitude': p.latitude,
                    'longitude': p.longitude,
                    'rating': p.rating,
                    'image_url': p.image_url,
                    'tags': p.tags,
                    'is_hidden_gem': str(p.is_hidden_gem),
                    'sustainability_score': p.sustainability_score,
                })

        self.stdout.write(
            self.style.SUCCESS(
                f"Done! Total verified destinations across India: {all_places.count()} (synced to data/tourist_places.csv)"
            )
        )
