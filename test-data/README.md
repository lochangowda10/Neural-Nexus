# SatyaSeal upload test set

Upload the twelve numbered files individually through the verification workspace. Start with 01-genuine.png and 05-edited-cgpa.png. The latter should highlight just the CGPA field. See expected.csv for each verdict, diagnostic code, and flagged field.

The set contains synthetic digital documents, including simulated ink, erasure and perspective. Use it to check integration and regressions. Measuring camera or printer accuracy requires separately labeled physical photos.

## Demo configuration

The demo generator includes the dataset's public test issuer in its local registry. A fresh checkout can use the frontend demo launcher. For a checkout with older demo fixtures, run the following from the repository root in PowerShell to regenerate the local demo samples and registry together.

```powershell
cd backend
uv run python -m tests.make_demo
cd ../frontend
npm.cmd ci
npm.cmd run demo
```

The files can also be tested in an isolated verifier with SATYASEAL_LAYOUT set to backend/tests/layout_spec.json and SATYASEAL_REGISTRY set to test-data/registry.json. That registry is for this dataset only. All signatures and issuer identities in the test set are synthetic.
