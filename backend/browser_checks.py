"""Optional browser regression suite. Run with python manage.py test browser_checks."""
import os
from io import BytesIO
from tempfile import TemporaryDirectory
from uuid import uuid4
from zipfile import ZipFile

from django.conf import settings
from django.http import FileResponse
from django.test import LiveServerTestCase, override_settings
from django.urls import include, path, re_path
from django.views.static import serve
from PIL import Image
from playwright.sync_api import sync_playwright

# The Django test runner disables DEBUG, so mount only the public test site here.
public = settings.BASE_DIR.parent / "frontend"
urlpatterns = [
    path("api/", include("afterglow.urls")),
    path("", lambda request: FileResponse((public / "index.html").open("rb"))),
    re_path(r"^(?P<path>.*)$", serve, {"document_root": public}),
]


@override_settings(ROOT_URLCONF="browser_checks")
class SharingInChromium(LiveServerTestCase):
    host = "127.0.0.1"

    def test_owner_and_mobile_guests(self):
        errors = []
        with TemporaryDirectory() as uploads, override_settings(MEDIA_ROOT=uploads), sync_playwright() as pw:
            browser = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM_PATH"),
                args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
            )
            try:
                owner = browser.new_page(
                    viewport={"width": 1366, "height": 820}, reduced_motion="reduce",
                    permissions=["microphone", "clipboard-read", "clipboard-write"],
                )
                guest = browser.new_page(
                    viewport={"width": 390, "height": 844}, reduced_motion="reduce",
                )
                for page in (owner, guest):
                    page.on("pageerror", lambda exc: errors.append(str(exc)))
                    page.set_default_timeout(15000)
                owner.goto(self.live_server_url)
                owner.wait_for_selector(".planet.ready")
                owner.click(".copy .btn")
                owner.fill("[name=name]", "Amani")
                owner.fill("[name=email]", "amani@example.org")
                owner.fill("[name=password]", uuid4().hex)
                owner.click("#auth-form button")
                owner.fill("#universe-form [name=title]", "Graduation")
                owner.select_option("[name=theme]", "rose")
                owner.click("#universe-form [type=submit]")
                owner.click("#share")
                owner.wait_for_selector("#qr svg")
                view = owner.input_value("#invite input")
                owner.select_option("#mode", "contribute")
                contribute = owner.input_value("#invite input")
                self.assertNotEqual(view, contribute)
                owner.click(".dismiss")

                photo = BytesIO()
                Image.new("RGB", (24, 16), "red").save(photo, "PNG")
                owner.click("#add")
                owner.select_option("#kind", "photo")
                owner.fill("#memory-form [name=title]", "Sunrise")
                owner.set_input_files("input[type=file]", {
                    "name": "sunrise.png", "mimeType": "image/png", "buffer": photo.getvalue(),
                })
                owner.click("#memory-form [type=submit]")
                owner.wait_for_selector(".entry:has-text('Sunrise')")

                owner.click("#add")
                owner.select_option("#kind", "audio")
                owner.fill("#memory-form [name=title]", "Our song")
                owner.click("#record")
                owner.wait_for_selector("#record:has-text('Stop recording')")
                owner.wait_for_selector("#record-status:has-text('1s')")
                owner.click("#record")
                owner.wait_for_selector("dialog audio:visible")
                owner.click("#memory-form [type=submit]")
                owner.wait_for_selector(".entry:has-text('Our song')")

                guest.goto(view)
                guest.wait_for_selector(".memory-star")
                self.assertEqual(guest.locator("#share,#settings,#add,#export").count(), 0)
                guest.locator(".memory-star").first.click()
                guest.wait_for_function("document.querySelector('.media audio')?.readyState >= 1")
                guest.click(".next")
                guest.wait_for_function("document.querySelector('.media img')?.naturalWidth === 24")
                guest.click(".dismiss")
                guest.goto(contribute)
                guest.click("#add")
                guest.fill("[name=title]", "A letter")
                guest.fill("[name=author_name]", "Alex")
                guest.fill("[name=story]", "We did it!")
                guest.click("#memory-form [type=submit]")
                guest.wait_for_selector("#notice:has-text('awaiting approval')")
                self.assertEqual(guest.locator(".entry:has-text('A letter')").count(), 0)

                owner.click("#reload")
                owner.click(".entry:has-text('A letter')")
                owner.click("[data-action=approve]")
                owner.wait_for_selector("#notice:has-text('approved')")
                guest.goto(view)
                guest.wait_for_selector(".entry:has-text('A letter')")
                with owner.expect_download() as download:
                    owner.click("#export")
                with ZipFile(download.value.path()) as archive:
                    self.assertIn("memories.json", archive.namelist())
                    self.assertEqual(len(archive.namelist()), 3)

                owner.click("#share")
                owner.click("#rotate")
                owner.click("#confirm")
                owner.wait_for_function(
                    "(old) => document.querySelector('#invite input').value !== old", arg=view
                )
                guest.reload()
                guest.wait_for_selector(".empty:has-text('invitation invalid')")
                self.assertFalse(errors, errors)
            finally:
                browser.close()
